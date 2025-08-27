import { Request, Response } from 'express';

export interface User {
  _id?: string;
  username: string;
  password: string;
  createdAt?: Date;
  updatedAt?: Date;
}

export interface Message {
  _id?: string;
  userId: string;
  username: string;
  content: string; // encrypted content
  encryptedKey: string; // RSA encrypted AES key
  iv: string; // initialization vector for AES
  timestamp: Date;
  createdAt?: Date;
}

export interface AuthRequest extends Request {
  user?: {
    id: string;
    username: string;
  };
}

export interface JWTPayload {
  id: string;
  username: string;
  iat?: number;
  exp?: number;
}

export interface EncryptionResult {
  encryptedData: string;
  encryptedKey: string;
  iv: string;
}

export interface DecryptionData {
  encryptedData: string;
  encryptedKey: string;
  iv: string;
}

export interface SSEClient {
  id: string;
  userId: string;
  username: string;
  response: Response;
  lastPing: Date;
}

export interface BroadcastMessage {
  type: 'message' | 'user_joined' | 'user_left' | 'ping';
  data?: any;
  timestamp: Date;
}

export interface RedisMessage {
  messageId: string;
  userId: string;
  username: string;
  encryptedContent: string;
  encryptedKey: string;
  iv: string;
  timestamp: string;
}
