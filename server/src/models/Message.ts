import mongoose, { Schema, Document } from 'mongoose';
import { Message as IMessage } from '../types';

export interface MessageDocument extends Omit<IMessage, '_id'>, Document {}

const MessageSchema = new Schema<MessageDocument>({
  userId: {
    type: String,
    required: true,
    index: true
  },
  username: {
    type: String,
    required: true
  },
  content: {
    type: String,
    required: true // This will be encrypted
  },
  encryptedKey: {
    type: String,
    required: true // RSA encrypted AES key
  },
  iv: {
    type: String,
    required: true // Initialization vector
  },
  timestamp: {
    type: Date,
    required: true,
    default: Date.now,
    index: true
  }
}, {
  timestamps: true
});

// Index for efficient querying
MessageSchema.index({ timestamp: -1 });
MessageSchema.index({ userId: 1, timestamp: -1 });

export default mongoose.model<MessageDocument>('Message', MessageSchema);
