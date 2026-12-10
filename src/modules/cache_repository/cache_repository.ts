import { CacheEntry } from './models/cache_entry';
import { CacheEntryTable } from './utils/cache_entry_table';
import type { IntegrityAndExpirationValidator } from '../integrity_and_expiration_validator/integrity_and_expiration_validator';

export interface CacheRepository {
  save(params: { key: string; entry: CacheEntry }): Promise<void>;
  read(key: string): Promise<CacheEntry | null>;
  delete(key: string): Promise<void>;
  deleteAll(): Promise<void>;
  readAll(): Promise<CacheEntry[]>;
  clearExpired(): Promise<number>;
}

export interface DatabaseAdapter {
  execute(sql: string, params?: any[]): Promise<void>;
  query(sql: string, params?: any[]): Promise<Record<string, any>[]>;
  insert(table: string, values: Record<string, any>, conflictAlgorithm?: 'replace' | 'ignore'): Promise<void>;
  delete(table: string, where?: string, whereArgs?: any[]): Promise<number>;
  rawDelete(sql: string, params?: any[]): Promise<number>;
}

export class InMemoryDatabaseAdapter implements DatabaseAdapter {
  private readonly store = new Map<string, Record<string, any>>();
  errorToThrow?: Error | null = null;

  async execute(_sql: string, _params?: any[]): Promise<void> {
    if (this.errorToThrow) throw this.errorToThrow;
  }

  async query(sql: string, params: any[] = []): Promise<Record<string, any>[]> {
    if (this.errorToThrow) throw this.errorToThrow;

    if (sql.includes('WHERE cache_key = ?')) {
      const key = params[0];
      if (key === undefined || key === null || key === '') return [];
      const entry = this.store.get(key);
      return entry ? [JSON.parse(JSON.stringify(entry))] : [];
    }

    return Array.from(this.store.values()).map((row) => JSON.parse(JSON.stringify(row)));
  }

  async insert(_table: string, values: Record<string, any>, _conflictAlgorithm = 'replace'): Promise<void> {
    if (this.errorToThrow) throw this.errorToThrow;
    const key = values.cache_key;
    if (key !== undefined && key !== null) {
      this.store.set(key, JSON.parse(JSON.stringify(values)));
    }
  }

  async delete(_table: string, where?: string, whereArgs: any[] = []): Promise<number> {
    if (this.errorToThrow) throw this.errorToThrow;
    if (!where) {
      const count = this.store.size;
      this.store.clear();
      return count;
    }
    if (where.includes('cache_key = ?')) {
      const key = whereArgs[0];
      if (key && this.store.has(key)) {
        this.store.delete(key);
        return 1;
      }
      return 0;
    }
    return 0;
  }

  async rawDelete(sql: string, params: any[] = []): Promise<number> {
    if (this.errorToThrow) throw this.errorToThrow;
    if (sql.includes('(created_at + (max_storage_seconds * 1000)) < ?')) {
      const nowEpoch = params[0] as number;
      let count = 0;
      for (const [key, row] of Array.from(this.store.entries())) {
        const createdAt = row.created_at as number;
        const maxStorageMs = (row.max_storage_seconds as number) * 1000;
        if (createdAt + maxStorageMs < nowEpoch) {
          this.store.delete(key);
          count++;
        }
      }
      return count;
    }
    return 0;
  }
}

export interface CacheRepositoryImplParams {
  integrityAndExpirationValidator?: IntegrityAndExpirationValidator;
  database?: DatabaseAdapter;
}

export class CacheRepositoryImpl implements CacheRepository {
  private readonly integrityAndExpirationValidator?: IntegrityAndExpirationValidator;
  private readonly db: DatabaseAdapter;
  errorToThrow?: Error | null = null;

  constructor(params: CacheRepositoryImplParams = {}) {
    this.integrityAndExpirationValidator = params.integrityAndExpirationValidator;
    this.db = params.database ?? new InMemoryDatabaseAdapter();
  }

  async save(params: { key: string; entry: CacheEntry }): Promise<void> {
    if (this.errorToThrow) throw this.errorToThrow;
    try {
      const map = params.entry.toJson();
      map.cache_key = params.key;
      await this.db.insert(CacheEntryTable.tableName, map, 'replace');
    } catch (e) {
      throw this.errorToThrow ?? e;
    }
  }

  async read(key: string): Promise<CacheEntry | null> {
    if (this.errorToThrow) throw this.errorToThrow;
    if (!key) return null;
    try {
      const results = await this.db.query(
        `SELECT * FROM ${CacheEntryTable.tableName} WHERE cache_key = ? LIMIT 1`,
        [key]
      );
      if (!results || results.length === 0) return null;
      const raw = results[0];
      if (!raw) return null;
      return CacheEntry.fromJson(raw);
    } catch (e) {
      throw this.errorToThrow ?? e;
    }
  }

  async delete(key: string): Promise<void> {
    if (this.errorToThrow) throw this.errorToThrow;
    if (!key) return;
    try {
      await this.db.delete(
        CacheEntryTable.tableName,
        'cache_key = ?',
        [key]
      );
    } catch (e) {
      throw this.errorToThrow ?? e;
    }
  }

  async deleteAll(): Promise<void> {
    if (this.errorToThrow) throw this.errorToThrow;
    try {
      await this.db.delete(CacheEntryTable.tableName);
    } catch (e) {
      throw this.errorToThrow ?? e;
    }
  }

  async clearExpired(): Promise<number> {
    if (this.errorToThrow) throw this.errorToThrow;
    try {
      const nowEpoch = Date.now();
      return await this.db.rawDelete(
        `DELETE FROM ${CacheEntryTable.tableName} WHERE (created_at + (max_storage_seconds * 1000)) < ?`,
        [nowEpoch]
      );
    } catch (e) {
      throw this.errorToThrow ?? e;
    }
  }

  async readAll(): Promise<CacheEntry[]> {
    if (this.errorToThrow) throw this.errorToThrow;
    try {
      const results = await this.db.query(`SELECT * FROM ${CacheEntryTable.tableName}`);
      return results.map((map) => CacheEntry.fromJson(map));
    } catch (e) {
      throw this.errorToThrow ?? e;
    }
  }
}

export class InMemoryCacheRepository implements CacheRepository {
  readonly store = new Map<string, CacheEntry>();
  errorToThrow?: Error | null = null;

  async save(params: { key: string; entry: CacheEntry }): Promise<void> {
    if (this.errorToThrow) throw this.errorToThrow;
    const copy = CacheEntry.fromJson(params.entry.toJson());
    this.store.set(params.key, copy);
  }

  async read(key: string): Promise<CacheEntry | null> {
    if (this.errorToThrow) throw this.errorToThrow;
    if (!key) return null;
    const entry = this.store.get(key);
    if (!entry) return null;
    return CacheEntry.fromJson(entry.toJson());
  }

  async delete(key: string): Promise<void> {
    if (this.errorToThrow) throw this.errorToThrow;
    if (!key) return;
    this.store.delete(key);
  }

  async deleteAll(): Promise<void> {
    if (this.errorToThrow) throw this.errorToThrow;
    this.store.clear();
  }

  async clearExpired(): Promise<number> {
    if (this.errorToThrow) throw this.errorToThrow;
    const nowEpoch = Date.now();
    let count = 0;
    for (const [key, entry] of Array.from(this.store.entries())) {
      const createdAt = entry.createdAt.getTime();
      const maxStorageMs = entry.maxStorageSeconds * 1000;
      if (createdAt + maxStorageMs < nowEpoch) {
        this.store.delete(key);
        count++;
      }
    }
    return count;
  }

  async readAll(): Promise<CacheEntry[]> {
    if (this.errorToThrow) throw this.errorToThrow;
    return Array.from(this.store.values()).map((e) => CacheEntry.fromJson(e.toJson()));
  }
}
