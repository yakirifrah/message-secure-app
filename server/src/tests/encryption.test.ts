import encryptionService from '../utils/encryption';

describe('Encryption Service', () => {
  describe('Message Encryption/Decryption', () => {
    it('should encrypt and decrypt a message successfully', () => {
      const originalMessage = 'Hello, this is a test message!';
      
      // Encrypt the message
      const encrypted = encryptionService.encryptMessage(originalMessage);
      
      expect(encrypted).toHaveProperty('encryptedData');
      expect(encrypted).toHaveProperty('encryptedKey');
      expect(encrypted).toHaveProperty('iv');
      expect(encrypted.encryptedData).not.toBe(originalMessage);
      
      // Decrypt the message
      const decrypted = encryptionService.decryptMessage({
        encryptedData: encrypted.encryptedData,
        encryptedKey: encrypted.encryptedKey,
        iv: encrypted.iv
      });
      
      expect(decrypted).toBe(originalMessage);
    });

    it('should produce different encrypted data for same message', () => {
      const message = 'Same message';
      
      const encrypted1 = encryptionService.encryptMessage(message);
      const encrypted2 = encryptionService.encryptMessage(message);
      
      // Should be different due to random IV and AES key
      expect(encrypted1.encryptedData).not.toBe(encrypted2.encryptedData);
      expect(encrypted1.encryptedKey).not.toBe(encrypted2.encryptedKey);
      expect(encrypted1.iv).not.toBe(encrypted2.iv);
      
      // But both should decrypt to the same message
      const decrypted1 = encryptionService.decryptMessage(encrypted1);
      const decrypted2 = encryptionService.decryptMessage(encrypted2);
      
      expect(decrypted1).toBe(message);
      expect(decrypted2).toBe(message);
    });

    it('should handle empty messages', () => {
      const emptyMessage = '';
      
      const encrypted = encryptionService.encryptMessage(emptyMessage);
      const decrypted = encryptionService.decryptMessage(encrypted);
      
      expect(decrypted).toBe(emptyMessage);
    });

    it('should handle unicode messages', () => {
      const unicodeMessage = '🚀 Hello 世界! 🌟 Testing émojis and spëcial chars';
      
      const encrypted = encryptionService.encryptMessage(unicodeMessage);
      const decrypted = encryptionService.decryptMessage(encrypted);
      
      expect(decrypted).toBe(unicodeMessage);
    });

    it('should fail with invalid encrypted data', () => {
      const originalMessage = 'Test message';
      const encrypted = encryptionService.encryptMessage(originalMessage);
      
      // Tamper with encrypted data
      const tamperedData = {
        ...encrypted,
        encryptedData: 'invalid-data'
      };
      
      expect(() => {
        encryptionService.decryptMessage(tamperedData);
      }).toThrow();
    });
  });

  describe('Storage Encryption/Decryption', () => {
    it('should encrypt and decrypt data for storage', () => {
      const originalData = 'Sensitive data for storage';
      
      const encrypted = encryptionService.encryptForStorage(originalData);
      
      expect(encrypted).toHaveProperty('encrypted');
      expect(encrypted).toHaveProperty('iv');
      expect(encrypted.encrypted).not.toBe(originalData);
      
      const decrypted = encryptionService.decryptFromStorage(
        encrypted.encrypted,
        encrypted.iv
      );
      
      expect(decrypted).toBe(originalData);
    });

    it('should produce different encrypted data for same storage data', () => {
      const data = 'Same storage data';
      
      const encrypted1 = encryptionService.encryptForStorage(data);
      const encrypted2 = encryptionService.encryptForStorage(data);
      
      // Should be different due to random IV
      expect(encrypted1.encrypted).not.toBe(encrypted2.encrypted);
      expect(encrypted1.iv).not.toBe(encrypted2.iv);
      
      // But both should decrypt to the same data
      const decrypted1 = encryptionService.decryptFromStorage(
        encrypted1.encrypted,
        encrypted1.iv
      );
      const decrypted2 = encryptionService.decryptFromStorage(
        encrypted2.encrypted,
        encrypted2.iv
      );
      
      expect(decrypted1).toBe(data);
      expect(decrypted2).toBe(data);
    });
  });

  describe('Public Key', () => {
    it('should return a valid RSA public key', () => {
      const publicKey = encryptionService.getPublicKey();
      
      expect(publicKey).toBeDefined();
      expect(typeof publicKey).toBe('string');
      expect(publicKey).toContain('-----BEGIN PUBLIC KEY-----');
      expect(publicKey).toContain('-----END PUBLIC KEY-----');
    });

    it('should return the same public key on multiple calls', () => {
      const publicKey1 = encryptionService.getPublicKey();
      const publicKey2 = encryptionService.getPublicKey();
      
      expect(publicKey1).toBe(publicKey2);
    });
  });
});
