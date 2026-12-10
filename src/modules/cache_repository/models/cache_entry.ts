export interface CacheEntryParams {
  cacheKey: string;
  cipherText: Uint8Array | number[];
  createdAt: Date;
  ttlSeconds: number;
  maxStorageSeconds: number;
  schemaVersion: number;
  encryptNonce?: Uint8Array | number[];
  authTag?: Uint8Array | number[];
  keyAlias?: string;
}

export class CacheEntry {
  readonly cacheKey: string;
  readonly cipherText: Uint8Array | number[];
  readonly encryptNonce?: Uint8Array | number[];
  readonly authTag?: Uint8Array | number[];
  readonly keyAlias?: string;
  readonly createdAt: Date;
  readonly ttlSeconds: number;
  readonly maxStorageSeconds: number;
  readonly schemaVersion: number;

  constructor(params: CacheEntryParams) {
    this.cacheKey = params.cacheKey;
    this.cipherText = params.cipherText;
    this.createdAt = params.createdAt;
    this.ttlSeconds = params.ttlSeconds;
    this.maxStorageSeconds = params.maxStorageSeconds;
    this.schemaVersion = params.schemaVersion;
    this.encryptNonce = params.encryptNonce;
    this.authTag = params.authTag;
    this.keyAlias = params.keyAlias;
  }

  toJson(): Record<string, any> {
    throw new Error('Not implemented');
  }

  static fromJson(_json: Record<string, any>): CacheEntry {
    throw new Error('Not implemented');
  }
}
