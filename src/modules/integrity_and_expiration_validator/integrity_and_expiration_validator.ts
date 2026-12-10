import type { CacheEntry } from '../cache_repository/models/cache_entry';
import type { CryptographyEngine } from '../cryptography_engine/cryptography_engine';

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

  isExpired(_params: { entry: CacheEntry }): Promise<boolean> {
    throw new Error('Not implemented');
  }

  isTtlExpired(_params: { entry: CacheEntry }): Promise<boolean> {
    throw new Error('Not implemented');
  }

  isCorrupted(_entry: CacheEntry): Promise<boolean> {
    throw new Error('Not implemented');
  }
}
