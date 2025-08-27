// Client-side encryption utilities for secure messaging
// Note: This uses Web Crypto API for proper AES-GCM encryption/decryption

export class ClientEncryption {
  private static instance: ClientEncryption;
  private serverPublicKey: CryptoKey | null = null;
  private userPrivateKey: CryptoKey | null = null;
  private userPublicKey: CryptoKey | null = null;

  private constructor() {}

  static getInstance(): ClientEncryption {
    if (!ClientEncryption.instance) {
      ClientEncryption.instance = new ClientEncryption();
    }
    return ClientEncryption.instance;
  }

  /**
   * Set the server's public key for encryption
   */
  async setServerPublicKey(publicKeyPem: string): Promise<void> {
    try {
      // Convert PEM to CryptoKey
      const publicKeyDer = this.pemToDer(publicKeyPem);
      this.serverPublicKey = await crypto.subtle.importKey(
        'spki',
        publicKeyDer,
        {
          name: 'RSA-OAEP',
          hash: 'SHA-256'
        },
        false,
        ['encrypt']
      );
    } catch (error) {
      console.error('Failed to import server public key:', error);
      throw new Error('Failed to set server public key');
    }
  }

  /**
   * Generate user key pair for client-side operations
   */
  async generateUserKeyPair(): Promise<void> {
    try {
      const keyPair = await crypto.subtle.generateKey(
        {
          name: 'RSA-OAEP',
          modulusLength: 2048,
          publicExponent: new Uint8Array([1, 0, 1]),
          hash: 'SHA-256'
        },
        true,
        ['encrypt', 'decrypt']
      );

      this.userPrivateKey = keyPair.privateKey;
      this.userPublicKey = keyPair.publicKey;
    } catch (error) {
      console.error('Failed to generate user key pair:', error);
      throw new Error('Failed to generate encryption keys');
    }
  }

  /**
   * Convert PEM to DER format
   */
  private pemToDer(pem: string): ArrayBuffer {
    const base64 = pem
      .replace(/-----BEGIN [^-]+-----/, '')
      .replace(/-----END [^-]+-----/, '')
      .replace(/\s/g, '');
    
    const binary = atob(base64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    return bytes.buffer;
  }

  /**
   * Decrypt a received message using the encryption metadata
   */
  async decryptMessage(encryptedContent: string, encryptedKey: string, iv: string): Promise<string> {
    try {
      if (!this.userPrivateKey) {
        // If no user private key, this means we need to decrypt server-encrypted messages
        // For now, return a placeholder indicating encryption is not properly set up
        return '[Message encrypted - decryption not available]';
      }

      // Decrypt the AES key using RSA-OAEP
      const encryptedKeyBuffer = new Uint8Array(
        atob(encryptedKey).split('').map(char => char.charCodeAt(0))
      );
      
      const aesKeyBuffer = await crypto.subtle.decrypt(
        {
          name: 'RSA-OAEP'
        },
        this.userPrivateKey,
        encryptedKeyBuffer
      );

      // Import the AES key
      const aesKey = await crypto.subtle.importKey(
        'raw',
        aesKeyBuffer,
        { name: 'AES-GCM' },
        false,
        ['decrypt']
      );

      // Split encrypted data and auth tag
      const [encryptedData, authTagBase64] = encryptedContent.split(':');
      const authTag = new Uint8Array(
        atob(authTagBase64).split('').map(char => char.charCodeAt(0))
      );

      // Decrypt the message
      const ivBuffer = new Uint8Array(
        atob(iv).split('').map(char => char.charCodeAt(0))
      );
      
      const encryptedDataBuffer = new Uint8Array(
        atob(encryptedData).split('').map(char => char.charCodeAt(0))
      );

      const decryptedBuffer = await crypto.subtle.decrypt(
        {
          name: 'AES-GCM',
          iv: ivBuffer,
          additionalData: new TextEncoder().encode('message-secure-app'),
          tagLength: 128
        },
        aesKey,
        new Uint8Array(Array.from(encryptedDataBuffer).concat(Array.from(authTag)))
      );

      return new TextDecoder().decode(decryptedBuffer);
    } catch (error) {
      console.error('Decryption failed:', error);
      return '[Decryption failed]';
    }
  }

  /**
   * Validate that encryption is properly set up
   */
  isReady(): boolean {
    return this.serverPublicKey !== null;
  }

  /**
   * Clear encryption state (on logout)
   */
  clear(): void {
    this.serverPublicKey = null;
    this.userPrivateKey = null;
    this.userPublicKey = null;
  }
}

// Export singleton instance
export const clientEncryption = ClientEncryption.getInstance();

// Utility functions for easy access
export const decryptMessage = (encryptedContent: string, encryptedKey: string, iv: string) => 
  clientEncryption.decryptMessage(encryptedContent, encryptedKey, iv);
export const setServerPublicKey = (publicKey: string) => clientEncryption.setServerPublicKey(publicKey);
export const clearEncryption = () => clientEncryption.clear();
