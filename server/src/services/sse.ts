import { Response } from 'express';
import { SSEClient, BroadcastMessage, RedisMessage } from '../types';
import logger from '../utils/logger';
import redisService from './redis';
import encryptionService from '../utils/encryption';

export class SSEService {
  private static instance: SSEService;
  private clients: Map<string, SSEClient> = new Map();
  private heartbeatInterval: NodeJS.Timeout | null = null;
  private readonly HEARTBEAT_INTERVAL = 30000; // 30 seconds
  private readonly REDIS_CHANNEL = 'messages';

  private constructor() {
    this.startHeartbeat();
    // Don't subscribe immediately - wait for Redis to be connected
  }

  public static getInstance(): SSEService {
    if (!SSEService.instance) {
      SSEService.instance = new SSEService();
    }
    return SSEService.instance;
  }

  public addClient(clientId: string, userId: string, username: string, response: Response): void {
    // Set SSE headers
    response.writeHead(200, {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache',
      'Connection': 'keep-alive',
      'Access-Control-Allow-Origin': process.env.CORS_ORIGIN || '*',
      'Access-Control-Allow-Headers': 'Cache-Control'
    });

    const client: SSEClient = {
      id: clientId,
      userId,
      username,
      response,
      lastPing: new Date()
    };

    this.clients.set(clientId, client);
    logger.info(`SSE client connected: ${username} (${clientId})`);

    // Send initial connection message
    this.sendToClient(clientId, {
      type: 'user_joined',
      data: { username, message: 'Connected to secure messaging' },
      timestamp: new Date()
    });

    // Handle client disconnect
    response.on('close', () => {
      this.removeClient(clientId);
    });

    response.on('error', (error) => {
      logger.error(`SSE client error for ${clientId}:`, error);
      this.removeClient(clientId);
    });
  }

  public removeClient(clientId: string): void {
    const client = this.clients.get(clientId);
    if (client) {
      this.clients.delete(clientId);
      logger.info(`SSE client disconnected: ${client.username} (${clientId})`);
      
      // Notify other clients
      this.broadcast({
        type: 'user_left',
        data: { username: client.username, message: 'User disconnected' },
        timestamp: new Date()
      }, clientId);
    }
  }

  public sendToClient(clientId: string, message: BroadcastMessage): void {
    const client = this.clients.get(clientId);
    if (client) {
      try {
        const data = JSON.stringify(message);
        client.response.write(`data: ${data}\n\n`);
        client.lastPing = new Date();
      } catch (error) {
        logger.error(`Error sending message to client ${clientId}:`, error);
        this.removeClient(clientId);
      }
    }
  }

  public broadcast(message: BroadcastMessage, excludeClientId?: string): void {
    const data = JSON.stringify(message);
    let sentCount = 0;

    this.clients.forEach((client, clientId) => {
      if (excludeClientId && clientId === excludeClientId) {
        return;
      }

      try {
        client.response.write(`data: ${data}\n\n`);
        client.lastPing = new Date();
        sentCount++;
      } catch (error) {
        logger.error(`Error broadcasting to client ${clientId}:`, error);
        this.removeClient(clientId);
      }
    });

    logger.debug(`Broadcast message sent to ${sentCount} clients`);
  }

  public getConnectedClients(): Array<{ id: string; username: string; userId: string }> {
    return Array.from(this.clients.values()).map(client => ({
      id: client.id,
      username: client.username,
      userId: client.userId
    }));
  }

  public getClientCount(): number {
    return this.clients.size;
  }

  private startHeartbeat(): void {
    this.heartbeatInterval = setInterval(() => {
      const now = new Date();
      const staleClients: string[] = [];

      this.clients.forEach((client, clientId) => {
        const timeSinceLastPing = now.getTime() - client.lastPing.getTime();
        
        if (timeSinceLastPing > this.HEARTBEAT_INTERVAL * 2) {
          // Client is stale, remove it
          staleClients.push(clientId);
        } else {
          // Send heartbeat
          try {
            client.response.write(': ping\n\n');
            client.lastPing = now;
          } catch (error) {
            staleClients.push(clientId);
          }
        }
      });

      // Remove stale clients
      staleClients.forEach(clientId => {
        this.removeClient(clientId);
      });

      if (this.clients.size > 0) {
        logger.debug(`Heartbeat sent to ${this.clients.size} clients`);
      }
    }, this.HEARTBEAT_INTERVAL);
  }

  private async subscribeToRedis(): Promise<void> {
    try {
      // Wait for Redis to be connected before subscribing
      if (!redisService.isRedisConnected()) {
        logger.warn('Redis not connected yet, waiting...');
        // Retry after a short delay
        setTimeout(() => this.subscribeToRedis(), 1000);
        return;
      }

      await redisService.subscribe(this.REDIS_CHANNEL, (message: RedisMessage) => {
        this.handleRedisMessage(message);
      });
      logger.info('SSE service subscribed to Redis channel');
    } catch (error) {
      logger.error('Failed to subscribe to Redis channel:', error);
      // Retry after a delay if subscription fails
      setTimeout(() => this.subscribeToRedis(), 5000);
    }
  }

  public async initializeRedisSubscription(): Promise<void> {
    await this.subscribeToRedis();
  }

  private handleRedisMessage(redisMessage: RedisMessage): void {
    try {
      // Decrypt the message content before broadcasting
      const decryptedContent = encryptionService.decryptMessage({
        encryptedData: redisMessage.encryptedContent,
        encryptedKey: redisMessage.encryptedKey,
        iv: redisMessage.iv
      });

      const broadcastMessage: BroadcastMessage = {
        type: 'message',
        data: {
          id: redisMessage.messageId,
          userId: redisMessage.userId,
          username: redisMessage.username,
          content: decryptedContent,
          timestamp: redisMessage.timestamp
        },
        timestamp: new Date(redisMessage.timestamp)
      };

      this.broadcast(broadcastMessage);
    } catch (error) {
      logger.error(`Error decrypting message ${redisMessage.messageId}:`, error);
      
      // Broadcast with error message if decryption fails
      const broadcastMessage: BroadcastMessage = {
        type: 'message',
        data: {
          id: redisMessage.messageId,
          userId: redisMessage.userId,
          username: redisMessage.username,
          content: '[Message could not be decrypted]',
          timestamp: redisMessage.timestamp
        },
        timestamp: new Date(redisMessage.timestamp)
      };

      this.broadcast(broadcastMessage);
    }
  }

  public async publishMessage(message: RedisMessage): Promise<void> {
    try {
      await redisService.publishMessage(this.REDIS_CHANNEL, message);
      logger.debug('Message published to Redis channel');
    } catch (error) {
      logger.error('Failed to publish message to Redis:', error);
      throw error;
    }
  }

  public destroy(): void {
    if (this.heartbeatInterval) {
      clearInterval(this.heartbeatInterval);
    }

    // Close all client connections
    this.clients.forEach((client, clientId) => {
      try {
        client.response.end();
      } catch (error) {
        logger.error(`Error closing client ${clientId}:`, error);
      }
    });

    this.clients.clear();
    logger.info('SSE service destroyed');
  }
}

export default SSEService.getInstance();
