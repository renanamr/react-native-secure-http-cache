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
    return {
      cache_key: this.cacheKey,
      cipher_text: this.cipherText instanceof Uint8Array ? Array.from(this.cipherText) : [...this.cipherText],
      encrypt_nonce: this.encryptNonce
        ? this.encryptNonce instanceof Uint8Array
          ? Array.from(this.encryptNonce)
          : [...this.encryptNonce]
        : null,
      auth_tag: this.authTag
        ? this.authTag instanceof Uint8Array
          ? Array.from(this.authTag)
          : [...this.authTag]
        : null,
      key_alias: this.keyAlias ?? null,
      created_at: this.createdAt.getTime(),
      ttl_seconds: this.ttlSeconds,
      max_storage_seconds: this.maxStorageSeconds,
      schema_version: this.schemaVersion,
    };
  }

  static fromJson(json: Record<string, any>): CacheEntry {
    const toNumbers = (val: any): number[] | undefined => {
      if (val === null || val === undefined) return undefined;
      if (val instanceof Uint8Array) return Array.from(val);
      if (Array.isArray(val)) return [...Array.from(val)];
      if (typeof val === 'object') return Object.values(val);
      return undefined;
    };

    return new CacheEntry({
      cacheKey: json.cache_key ?? json.cacheKey,
      cipherText: toNumbers(json.cipher_text ?? json.cipherText) ?? [],
      encryptNonce: toNumbers(json.encrypt_nonce ?? json.encryptNonce),
      authTag: toNumbers(json.auth_tag ?? json.authTag),
      keyAlias: (json.key_alias ?? json.keyAlias) || undefined,
      createdAt: typeof json.created_at === 'number'
        ? new Date(json.created_at)
        : json.createdAt instanceof Date
          ? json.createdAt
          : new Date(json.createdAt),
      ttlSeconds: json.ttl_seconds ?? json.ttlSeconds,
      maxStorageSeconds: json.max_storage_seconds ?? json.maxStorageSeconds ?? 0,
      schemaVersion: json.schema_version ?? json.schemaVersion,
    });
  }
}
