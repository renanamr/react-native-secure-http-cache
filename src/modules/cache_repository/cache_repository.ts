import { CacheEntry } from './models/cache_entry';
import type { IntegrityAndExpirationValidator } from '../integrity_and_expiration_validator/integrity_and_expiration_validator';

export interface CacheRepository {
  save(params: { key: string; entry: CacheEntry }): Promise<void>;
  read(key: string): Promise<CacheEntry | null>;
  delete(key: string): Promise<void>;
  deleteAll(): Promise<void>;
  readAll(): Promise<CacheEntry[]>;
  clearExpired(): Promise<number>;
}

export interface CacheRepositoryImplParams {
  integrityAndExpirationValidator: IntegrityAndExpirationValidator;
  database?: any;
}

export class CacheRepositoryImpl implements CacheRepository {
  private readonly integrityAndExpirationValidator: IntegrityAndExpirationValidator;

  constructor(params: CacheRepositoryImplParams) {
    this.integrityAndExpirationValidator = params.integrityAndExpirationValidator;
  }

  save(_params: { key: string; entry: CacheEntry }): Promise<void> {
    throw new Error('Not implemented');
  }

  read(_key: string): Promise<CacheEntry | null> {
    throw new Error('Not implemented');
  }

  delete(_key: string): Promise<void> {
    throw new Error('Not implemented');
  }

  deleteAll(): Promise<void> {
    throw new Error('Not implemented');
  }

  readAll(): Promise<CacheEntry[]> {
    throw new Error('Not implemented');
  }

  clearExpired(): Promise<number> {
    throw new Error('Not implemented');
  }
}
