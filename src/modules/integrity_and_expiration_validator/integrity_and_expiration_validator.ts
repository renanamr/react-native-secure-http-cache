import type { CacheEntry } from '../cache_repository/models/cache_entry';
import type { CryptographyEngine } from '../cryptography_engine/cryptography_engine';
import { EncryptedPayload } from '../cryptography_engine/models/encrypted_payload';

export interface IntegrityAndExpirationValidator {
  isExpired(params: { entry: CacheEntry }): Promise<boolean>;
  isTtlExpired(params: { entry: CacheEntry }): Promise<boolean>;
  isCorrupted(entry: CacheEntry): Promise<boolean>;
}

export class IntegrityAndExpirationValidatorImpl implements IntegrityAndExpirationValidator {
  private readonly cryptographyEngine: CryptographyEngine;

  constructor(params: { cryptographyEngine: CryptographyEngine }) {
    this.cryptographyEngine = params.cryptographyEngine;
  }

  async isExpired(params: { entry: CacheEntry }): Promise<boolean> {
    if (!params || !params.entry) {
      throw new Error('Entry cannot be null or undefined');
    }
    if (params.entry.maxStorageSeconds < 0) {
      throw new Error('Max storage cannot be negative');
    }
    const expirationTime = params.entry.createdAt.getTime() + params.entry.maxStorageSeconds * 1000;
    return Date.now() > expirationTime;
  }

  async isTtlExpired(params: { entry: CacheEntry }): Promise<boolean> {
    if (!params || !params.entry) {
      throw new Error('Entry cannot be null or undefined');
    }
    if (params.entry.ttlSeconds < 0) {
      throw new Error('TTL cannot be negative');
    }
    const ttlExpirationTime = params.entry.createdAt.getTime() + params.entry.ttlSeconds * 1000;
    return Date.now() > ttlExpirationTime;
  }

  async isCorrupted(entry: CacheEntry): Promise<boolean> {
    if (!entry) {
      throw new Error('Entry cannot be null or undefined');
    }

    const cipherTextArr = entry.cipherText ? Array.from(entry.cipherText) : [];
    if (cipherTextArr.length === 0 && entry.ttlSeconds > 0) {
      return true;
    }

    if (
      entry.keyAlias !== undefined &&
      entry.keyAlias !== null &&
      entry.encryptNonce !== undefined &&
      entry.encryptNonce !== null &&
      entry.authTag !== undefined &&
      entry.authTag !== null
    ) {
      if (entry.authTag.length !== 16 || entry.encryptNonce.length !== 12) {
        return true;
      }

      try {
        const payload = new EncryptedPayload({
          cipherText: entry.cipherText,
          encryptNonce: entry.encryptNonce,
          authTag: entry.authTag,
          keyAlias: entry.keyAlias,
          algorithmId: 'AES-256-GCM',
        });

        await this.cryptographyEngine.decrypt({
          payload,
          createdAt: entry.createdAt,
          ttlSeconds: entry.ttlSeconds,
          maxStorageSeconds: entry.maxStorageSeconds,
          cacheKey: entry.cacheKey,
        });

        return false;
      } catch (e: any) {
        const msg = String(e?.message ?? e);
        if (msg.includes('SecureStorageError')) {
          throw e;
        }
        return true;
      }
    }

    return false;
  }
}
