import * as crypto from 'crypto';
import * as fs from 'fs';
import * as path from 'path';
import { EncryptionResult, DecryptionData } from '../types';

export class EncryptionService {
  private static instance: EncryptionService;
  private publicKey!: string;
  private privateKey!: string;

  private constructor() {
    this.initializeKeys();
  }

  public static getInstance(): EncryptionService {
    if (!EncryptionService.instance) {
      EncryptionService.instance = new EncryptionService();
    }
    return EncryptionService.instance;
  }

  private initializeKeys(): void {
    const keysDir = path.join(__dirname, '../../keys');
    const publicKeyPath = path.join(keysDir, 'public.pem');
    const privateKeyPath = path.join(keysDir, 'private.pem');

    // Create keys directory if it doesn't exist
    if (!fs.existsSync(keysDir)) {
      fs.mkdirSync(keysDir, { recursive: true });
    }

    // Generate RSA key pair if keys don't exist
    if (!fs.existsSync(publicKeyPath) || !fs.existsSync(privateKeyPath)) {
      this.generateKeyPair(publicKeyPath, privateKeyPath);
    }

    this.publicKey = fs.readFileSync(publicKeyPath, 'utf8');
    this.privateKey = fs.readFileSync(privateKeyPath, 'utf8');
  }

  private generateKeyPair(publicKeyPath: string, privateKeyPath: string): void {
    const { publicKey, privateKey } = crypto.generateKeyPairSync('rsa', {
      modulusLength: 2048,
      publicKeyEncoding: {
        type: 'spki',
        format: 'pem'
      },
      privateKeyEncoding: {
        type: 'pkcs8',
        format: 'pem'
      }
    });

    fs.writeFileSync(publicKeyPath, publicKey);
    fs.writeFileSync(privateKeyPath, privateKey);
  }

  public getPublicKey(): string {
    return this.publicKey;
  }

  /**
   * Encrypts a message using AES-GCM and wraps the key with RSA-OAEP
   */
  public encryptMessage(message: string): EncryptionResult {
    // Generate a random AES key
    const aesKey = crypto.randomBytes(32); // 256-bit key
    const iv = crypto.randomBytes(16); // 128-bit IV

    // Encrypt the message with AES-GCM
    const cipher = crypto.createCipheriv('aes-256-gcm', aesKey, iv);
    cipher.setAAD(Buffer.from('message-secure-app'));
    
    let encryptedData = cipher.update(message, 'utf8', 'base64');
    encryptedData += cipher.final('base64');
    
    const authTag = cipher.getAuthTag();
    const encryptedMessage = encryptedData + ':' + authTag.toString('base64');

    // Encrypt the AES key with RSA-OAEP
    const encryptedKey = crypto.publicEncrypt(
      {
        key: this.publicKey,
        padding: crypto.constants.RSA_PKCS1_OAEP_PADDING,
        oaepHash: 'sha256'
      },
      aesKey
    ).toString('base64');

    return {
      encryptedData: encryptedMessage,
      encryptedKey,
      iv: iv.toString('base64')
    };
  }

  /**
   * Decrypts a message by first unwrapping the AES key with RSA-OAEP
   */
  public decryptMessage(data: DecryptionData): string {
    try {
      // Decrypt the AES key with RSA-OAEP
      const aesKey = crypto.privateDecrypt(
        {
          key: this.privateKey,
          padding: crypto.constants.RSA_PKCS1_OAEP_PADDING,
          oaepHash: 'sha256'
        },
        Buffer.from(data.encryptedKey, 'base64')
      );

      // Split encrypted data and auth tag
      const [encryptedData, authTagBase64] = data.encryptedData.split(':');
      const authTag = Buffer.from(authTagBase64, 'base64');

      // Decrypt the message with AES-GCM
      const ivBuffer = Buffer.from(data.iv, 'base64');
      const decipher = crypto.createDecipheriv('aes-256-gcm', aesKey, ivBuffer);
      decipher.setAAD(Buffer.from('message-secure-app'));
      decipher.setAuthTag(authTag);

      let decryptedMessage = decipher.update(encryptedData, 'base64', 'utf8');
      decryptedMessage += decipher.final('utf8');

      return decryptedMessage;
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : String(error);
      throw new Error('Failed to decrypt message: ' + errorMessage);
    }
  }

  /**
   * Encrypts data at rest for database storage
   */
  public encryptForStorage(data: string): { encrypted: string; iv: string } {
    const key = crypto.scryptSync(process.env.JWT_SECRET || 'fallback-key', 'salt', 32);
    const iv = crypto.randomBytes(16);
    
    const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
    let encrypted = cipher.update(data, 'utf8', 'base64');
    encrypted += cipher.final('base64');
    
    const authTag = cipher.getAuthTag();
    const encryptedWithTag = encrypted + ':' + authTag.toString('base64');

    return {
      encrypted: encryptedWithTag,
      iv: iv.toString('base64')
    };
  }

  /**
   * Decrypts data from database storage
   */
  public decryptFromStorage(encrypted: string, iv: string): string {
    try {
      const key = crypto.scryptSync(process.env.JWT_SECRET || 'fallback-key', 'salt', 32);
      const ivBuffer = Buffer.from(iv, 'base64');
      
      const [encryptedData, authTagBase64] = encrypted.split(':');
      const authTag = Buffer.from(authTagBase64, 'base64');

      const decipher = crypto.createDecipheriv('aes-256-gcm', key, ivBuffer);
      decipher.setAuthTag(authTag);

      let decrypted = decipher.update(encryptedData, 'base64', 'utf8');
      decrypted += decipher.final('utf8');

      return decrypted;
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : String(error);
      throw new Error('Failed to decrypt from storage: ' + errorMessage);
    }
  }
}

export default EncryptionService.getInstance();
