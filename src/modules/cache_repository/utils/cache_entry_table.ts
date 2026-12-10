export class CacheEntryTable {
  static readonly tableModel: string = `
          CREATE TABLE cache_entries (
            cache_key TEXT PRIMARY KEY,
            cipher_text BLOB NOT NULL,
            encrypt_nonce BLOB,
            auth_tag BLOB,
            key_alias TEXT,
            created_at INTEGER NOT NULL,
            ttl_seconds INTEGER NOT NULL,
            max_storage_seconds INTEGER NOT NULL,
            schema_version INTEGER NOT NULL
          )
        `;

  static readonly tableName: string = 'cache_entries';
}
