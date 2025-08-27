import { createClient, RedisClientType } from 'redis';
import { RedisMessage } from '../types';
import logger from '../utils/logger';

export class RedisService {
  private static instance: RedisService;
  private publisher: RedisClientType;
  private subscriber: RedisClientType;
  private isConnected: boolean = false;

  private constructor() {
    this.publisher = createClient({
      url: process.env.REDIS_URL || 'redis://localhost:6379'
    });

    this.subscriber = createClient({
      url: process.env.REDIS_URL || 'redis://localhost:6379'
    });

    this.setupEventHandlers();
  }

  public static getInstance(): RedisService {
    if (!RedisService.instance) {
      RedisService.instance = new RedisService();
    }
    return RedisService.instance;
  }

  private setupEventHandlers(): void {
    this.publisher.on('error', (err) => {
      logger.error('Redis Publisher Error:', err);
    });

    this.subscriber.on('error', (err) => {
      logger.error('Redis Subscriber Error:', err);
    });

    this.publisher.on('connect', () => {
      logger.info('Redis Publisher connected');
    });

    this.subscriber.on('connect', () => {
      logger.info('Redis Subscriber connected');
    });
  }

  public async connect(): Promise<void> {
    try {
      await Promise.all([
        this.publisher.connect(),
        this.subscriber.connect()
      ]);
      this.isConnected = true;
      logger.info('Redis services connected successfully');
    } catch (error) {
      logger.error('Failed to connect to Redis:', error);
      throw error;
    }
  }

  public async disconnect(): Promise<void> {
    try {
      await Promise.all([
        this.publisher.disconnect(),
        this.subscriber.disconnect()
      ]);
      this.isConnected = false;
      logger.info('Redis services disconnected');
    } catch (error) {
      logger.error('Error disconnecting from Redis:', error);
    }
  }

  public async publishMessage(channel: string, message: RedisMessage): Promise<void> {
    if (!this.isConnected) {
      throw new Error('Redis is not connected');
    }

    try {
      const messageString = JSON.stringify(message);
      await this.publisher.publish(channel, messageString);
      logger.debug(`Message published to channel ${channel}`);
    } catch (error) {
      logger.error('Error publishing message:', error);
      throw error;
    }
  }

  public async subscribe(channel: string, callback: (message: RedisMessage) => void): Promise<void> {
    if (!this.isConnected) {
      throw new Error('Redis is not connected');
    }

    try {
      await this.subscriber.subscribe(channel, (messageString) => {
        try {
          const message: RedisMessage = JSON.parse(messageString);
          callback(message);
        } catch (error) {
          logger.error('Error parsing Redis message:', error);
        }
      });
      logger.info(`Subscribed to channel: ${channel}`);
    } catch (error) {
      logger.error('Error subscribing to channel:', error);
      throw error;
    }
  }

  public async unsubscribe(channel: string): Promise<void> {
    if (!this.isConnected) {
      return;
    }

    try {
      await this.subscriber.unsubscribe(channel);
      logger.info(`Unsubscribed from channel: ${channel}`);
    } catch (error) {
      logger.error('Error unsubscribing from channel:', error);
    }
  }

  public isRedisConnected(): boolean {
    return this.isConnected;
  }
}

export default RedisService.getInstance();
