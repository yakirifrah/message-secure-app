import { Router, Response } from 'express';
import { v4 as uuidv4 } from 'uuid';
import Message from '../models/Message';
import { AuthRequest, RedisMessage } from '../types';
import { authenticateToken } from '../middleware/auth';
import encryptionService from '../utils/encryption';
import sseService from '../services/sse';
import logger from '../utils/logger';

const router = Router();

// Get server's public key for encryption
router.get('/public-key', (req: AuthRequest, res: Response): void => {
  try {
    const publicKey = encryptionService.getPublicKey();
    res.json({ publicKey });
  } catch (error) {
    logger.error('Error getting public key:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Send a new message
router.post('/', authenticateToken, async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { content } = req.body;
    const user = req.user!;

    if (!content || typeof content !== 'string' || content.trim().length === 0) {
      res.status(400).json({ error: 'Message content is required' });
      return;
    }

    if (content.length > 1000) {
      res.status(400).json({ error: 'Message content too long (max 1000 characters)' });
      return;
    }

    // Encrypt the message
    const encryptionResult = encryptionService.encryptMessage(content.trim());

    // Create message document
    const message = new Message({
      userId: user.id,
      username: user.username,
      content: encryptionResult.encryptedData,
      encryptedKey: encryptionResult.encryptedKey,
      iv: encryptionResult.iv,
      timestamp: new Date()
    });

    // Save to database
    const savedMessage = await message.save();

    // Prepare Redis message for broadcasting
    const redisMessage: RedisMessage = {
      messageId: (savedMessage._id as any).toString(),
      userId: user.id,
      username: user.username,
      encryptedContent: encryptionResult.encryptedData,
      encryptedKey: encryptionResult.encryptedKey,
      iv: encryptionResult.iv,
      timestamp: savedMessage.timestamp.toISOString()
    };

    // Publish to Redis for broadcasting
    await sseService.publishMessage(redisMessage);

    logger.info(`Message sent by ${user.username}: ${savedMessage._id}`);

    res.status(201).json({
      message: 'Message sent successfully',
      data: {
        id: savedMessage._id as any,
        timestamp: savedMessage.timestamp
      }
    });
  } catch (error) {
    logger.error('Error sending message:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Get message history
router.get('/', authenticateToken, async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const page = parseInt(req.query.page as string) || 1;
    const limit = Math.min(parseInt(req.query.limit as string) || 50, 100);
    const skip = (page - 1) * limit;

    const messages = await Message.find()
      .sort({ timestamp: -1 })
      .skip(skip)
      .limit(limit)
      .lean();

    // Decrypt messages for the authenticated user
    const decryptedMessages = messages.map(message => {
      try {
        const decryptedContent = encryptionService.decryptMessage({
          encryptedData: message.content,
          encryptedKey: message.encryptedKey,
          iv: message.iv
        });

        return {
          id: message._id,
          userId: message.userId,
          username: message.username,
          content: decryptedContent,
          timestamp: message.timestamp
        };
      } catch (error) {
        logger.error(`Error decrypting message ${message._id}:`, error);
        return {
          id: message._id,
          userId: message.userId,
          username: message.username,
          content: '[Message could not be decrypted]',
          timestamp: message.timestamp
        };
      }
    });

    const totalMessages = await Message.countDocuments();
    const totalPages = Math.ceil(totalMessages / limit);

    res.json({
      messages: decryptedMessages.reverse(), // Return in chronological order
      pagination: {
        currentPage: page,
        totalPages,
        totalMessages,
        hasNextPage: page < totalPages,
        hasPrevPage: page > 1
      }
    });
  } catch (error) {
    logger.error('Error fetching messages:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// SSE endpoint for real-time messages
router.get('/stream', async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    // Handle token from query parameter for SSE (EventSource limitation)
    const token = req.query.token as string;
    
    if (!token) {
      res.status(401).json({ error: 'Access token required' });
      return;
    }

    // Verify token manually since we can't use middleware with query params
    const jwt = require('jsonwebtoken');
    let decoded;
    try {
      decoded = jwt.verify(token, process.env.JWT_SECRET || 'fallback-secret');
    } catch (error) {
      logger.error('Token verification failed:', error);
      res.status(403).json({ error: 'Invalid or expired token' });
      return;
    }

    const user = {
      id: decoded.id,
      username: decoded.username
    };

    const clientId = uuidv4();

    // Add client to SSE service
    sseService.addClient(clientId, user.id, user.username, res);

    logger.info(`SSE stream opened for ${user.username} (${clientId})`);
  } catch (error) {
    logger.error('Error setting up SSE stream:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Get connected users count
router.get('/stats', authenticateToken, (req: AuthRequest, res: Response): void => {
  try {
    const connectedClients = sseService.getConnectedClients();
    const clientCount = sseService.getClientCount();

    res.json({
      connectedUsers: clientCount,
      clients: connectedClients.map(client => ({
        username: client.username,
        userId: client.userId
      }))
    });
  } catch (error) {
    logger.error('Error getting stats:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

export default router;
