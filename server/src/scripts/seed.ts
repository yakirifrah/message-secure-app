import mongoose from 'mongoose';
import dotenv from 'dotenv';
import User from '../models/User';
import Message from '../models/Message';
import encryptionService from '../utils/encryption';
import logger from '../utils/logger';

// Load environment variables
dotenv.config();

const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://localhost:27017/message-secure-app';

const seedUsers = [
  { username: 'alice', password: 'password123' },
  { username: 'bob', password: 'password123' },
  { username: 'charlie', password: 'password123' },
  { username: 'diana', password: 'password123' },
  { username: 'eve', password: 'password123' }
];

const seedMessages = [
  'Hello everyone! Welcome to our secure messaging app.',
  'This is a test message to demonstrate the encryption functionality.',
  'The weather is beautiful today! 🌞',
  'Has anyone tried the new encryption features?',
  'I love how secure this messaging system is!',
  'Testing real-time message broadcasting...',
  'The SSE implementation works great!',
  'MongoDB integration is working perfectly.',
  'Redis pub/sub is handling message distribution well.',
  'This is the final test message for the seed script.'
];

async function connectDB(): Promise<void> {
  try {
    await mongoose.connect(MONGODB_URI);
    logger.info('Connected to MongoDB for seeding');
  } catch (error) {
    logger.error('MongoDB connection error:', error);
    process.exit(1);
  }
}

async function clearDatabase(): Promise<void> {
  try {
    await User.deleteMany({});
    await Message.deleteMany({});
    logger.info('Cleared existing data');
  } catch (error) {
    logger.error('Error clearing database:', error);
    throw error;
  }
}

async function createUsers(): Promise<any[]> {
  try {
    const users = [];
    
    for (const userData of seedUsers) {
      const user = new User(userData);
      await user.save();
      users.push(user);
      logger.info(`Created user: ${userData.username}`);
    }
    
    return users;
  } catch (error) {
    logger.error('Error creating users:', error);
    throw error;
  }
}

async function createMessages(users: any[]): Promise<void> {
  try {
    const messages = [];
    
    for (let i = 0; i < seedMessages.length; i++) {
      const user = users[i % users.length];
      const messageContent = seedMessages[i];
      
      // Encrypt the message
      const encryptionResult = encryptionService.encryptMessage(messageContent);
      
      const message = new Message({
        userId: user._id.toString(),
        username: user.username,
        content: encryptionResult.encryptedData,
        encryptedKey: encryptionResult.encryptedKey,
        iv: encryptionResult.iv,
        timestamp: new Date(Date.now() - (seedMessages.length - i) * 60000) // Spread messages over time
      });
      
      await message.save();
      messages.push(message);
      logger.info(`Created message by ${user.username}: "${messageContent.substring(0, 30)}..."`);
    }
    
    logger.info(`Created ${messages.length} messages`);
  } catch (error) {
    logger.error('Error creating messages:', error);
    throw error;
  }
}

async function seed(): Promise<void> {
  try {
    logger.info('Starting database seeding...');
    
    // Connect to database
    await connectDB();
    
    // Clear existing data
    await clearDatabase();
    
    // Create users
    const users = await createUsers();
    
    // Create messages
    await createMessages(users);
    
    logger.info('Database seeding completed successfully!');
    logger.info(`Created ${seedUsers.length} users and ${seedMessages.length} messages`);
    
    // Display user credentials
    logger.info('\n=== Test User Credentials ===');
    seedUsers.forEach(user => {
      logger.info(`Username: ${user.username}, Password: ${user.password}`);
    });
    logger.info('=============================\n');
    
  } catch (error) {
    logger.error('Seeding failed:', error);
    process.exit(1);
  } finally {
    await mongoose.connection.close();
    logger.info('Database connection closed');
    process.exit(0);
  }
}

// Handle script termination
process.on('SIGINT', async () => {
  logger.info('Seeding interrupted');
  await mongoose.connection.close();
  process.exit(0);
});

process.on('SIGTERM', async () => {
  logger.info('Seeding terminated');
  await mongoose.connection.close();
  process.exit(0);
});

// Run the seed script
if (require.main === module) {
  seed();
}

export default seed;
