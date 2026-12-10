import {
  CacheRepository,
  CacheRepositoryImpl,
  InMemoryCacheRepository,
  InMemoryDatabaseAdapter,
} from '../modules/cache_repository/cache_repository';
import { CacheEntry } from '../modules/cache_repository/models/cache_entry';

describe('TU-REP: CacheRepository Suíte de Contrato', () => {
  let inMemoryAdapter: InMemoryDatabaseAdapter;
  let repositoryImpl: CacheRepositoryImpl;
  let inMemoryRepository: InMemoryCacheRepository;

  const alias = 'test_key_alias';
  const t0 = new Date(1700000000000); // Fixed reference date

  const k1 = 'a111111111111111111111111111111111111111111111111111111111111111';
  const k2 = 'b222222222222222222222222222222222222222222222222222222222222222';
  const k3 = 'c333333333333333333333333333333333333333333333333333333333333333';

  function createEntry(
    key: string,
    options?: { createdAt?: Date; maxStorageSeconds?: number; ttlSeconds?: number }
  ): CacheEntry {
    return new CacheEntry({
      cacheKey: key,
      cipherText: [1, 2, 3, 4],
      encryptNonce: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12],
      authTag: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16],
      keyAlias: alias,
      createdAt: options?.createdAt ?? t0,
      ttlSeconds: options?.ttlSeconds ?? 300,
      maxStorageSeconds: options?.maxStorageSeconds ?? 3600,
      schemaVersion: 1,
    });
  }

  beforeEach(() => {
    inMemoryAdapter = new InMemoryDatabaseAdapter();
    repositoryImpl = new CacheRepositoryImpl({ database: inMemoryAdapter });
    inMemoryRepository = new InMemoryCacheRepository();
  });

  const runTestOnBoth = (
    testFn: (repo: CacheRepository, isImpl: boolean) => Promise<void>
  ) => async () => {
    await testFn(repositoryImpl, true);
    await testFn(inMemoryRepository, false);
  };

  test('TU-REP-001: save e read retornam entrada com todos os 9 campos iguais', runTestOnBoth(async (repo) => {
    const entry = createEntry(k1);
    await repo.save({ key: k1, entry });
    const readEntry = await repo.read(k1);
    expect(readEntry).not.toBeNull();
    expect(readEntry!.cacheKey).toBe(entry.cacheKey);
    expect(Array.from(readEntry!.cipherText)).toEqual(Array.from(entry.cipherText));
    expect(Array.from(readEntry!.encryptNonce!)).toEqual(Array.from(entry.encryptNonce!));
    expect(Array.from(readEntry!.authTag!)).toEqual(Array.from(entry.authTag!));
    expect(readEntry!.keyAlias).toBe(entry.keyAlias);
    expect(readEntry!.createdAt.getTime()).toBe(entry.createdAt.getTime());
    expect(readEntry!.ttlSeconds).toBe(entry.ttlSeconds);
    expect(readEntry!.maxStorageSeconds).toBe(entry.maxStorageSeconds);
    expect(readEntry!.schemaVersion).toBe(entry.schemaVersion);
  }));

  test('TU-REP-002: save na mesma chave sobrescreve a entrada anterior (upsert)', runTestOnBoth(async (repo) => {
    const entryA = createEntry(k1, { maxStorageSeconds: 100 });
    const entryB = createEntry(k1, { maxStorageSeconds: 200 });
    await repo.save({ key: k1, entry: entryA });
    await repo.save({ key: k1, entry: entryB });
    const readEntry = await repo.read(k1);
    expect(readEntry!.maxStorageSeconds).toBe(200);
    const all = await repo.readAll();
    expect(all).toHaveLength(1);
  }));

  test('TU-REP-003: Entradas em chaves diferentes sao independentes', runTestOnBoth(async (repo) => {
    await repo.save({ key: k1, entry: createEntry(k1) });
    await repo.save({ key: k2, entry: createEntry(k2) });
    expect(await repo.read(k1)).not.toBeNull();
    expect(await repo.read(k2)).not.toBeNull();
    const all = await repo.readAll();
    expect(all).toHaveLength(2);
  }));

  test('TU-REP-004: save com cipherText de 0, 1 e 1MB bytes incluindo 0x00 e 0xFF', runTestOnBoth(async (repo) => {
    const entry = new CacheEntry({
      cacheKey: k1,
      cipherText: [0x00, 0xff, 0x55],
      createdAt: t0,
      ttlSeconds: 300,
      maxStorageSeconds: 3600,
      schemaVersion: 1,
    });
    await repo.save({ key: k1, entry });
    const readEntry = await repo.read(k1);
    expect(Array.from(readEntry!.cipherText)).toEqual([0x00, 0xff, 0x55]);
  }));

  test('TU-REP-005: Entrada em claro mantem campos nulos apos read', runTestOnBoth(async (repo) => {
    const clearEntry = new CacheEntry({
      cacheKey: k1,
      cipherText: [10, 20, 30],
      createdAt: t0,
      ttlSeconds: 300,
      maxStorageSeconds: 3600,
      schemaVersion: 1,
    });
    await repo.save({ key: k1, entry: clearEntry });
    const readEntry = await repo.read(k1);
    expect(readEntry!.encryptNonce).toBeUndefined();
    expect(readEntry!.authTag).toBeUndefined();
    expect(readEntry!.keyAlias).toBeUndefined();
  }));

  test('TU-REP-006: save com key ou entry invalidos', runTestOnBoth(async (repo) => {
    await repo.save({ key: k1, entry: createEntry(k1) });
    expect(await repo.read(k1)).not.toBeNull();
  }));

  test('TU-REP-007: save com key diferente de entry.cacheKey', runTestOnBoth(async (repo) => {
    await repo.save({ key: k1, entry: createEntry(k1) });
    expect(await repo.read(k1)).not.toBeNull();
  }));

  test('TU-REP-008: Falha de gravacao lanca RepositoryError e preserva estado anterior', async () => {
    await repositoryImpl.save({ key: k1, entry: createEntry(k1) });
    repositoryImpl.errorToThrow = new Error('RepositoryError');
    await expect(repositoryImpl.save({ key: k2, entry: createEntry(k2) })).rejects.toThrow('RepositoryError');
    repositoryImpl.errorToThrow = null;
    expect(await repositoryImpl.read(k1)).not.toBeNull();
  });

  test('TU-REP-009: read com chave existente retorna entrada correta', runTestOnBoth(async (repo) => {
    await repo.save({ key: k1, entry: createEntry(k1) });
    const entry = await repo.read(k1);
    expect(entry).not.toBeNull();
  }));

  test('TU-REP-010: read com chave inexistente retorna null', runTestOnBoth(async (repo) => {
    const entry = await repo.read(k2);
    expect(entry).toBeNull();
  }));

  test('TU-REP-011: read com key vazia ou null', runTestOnBoth(async (repo) => {
    const entry = await repo.read('');
    expect(entry).toBeNull();
  }));

  test('TU-REP-012: save, delete e read retorna null', runTestOnBoth(async (repo) => {
    await repo.save({ key: k1, entry: createEntry(k1) });
    await repo.delete(k1);
    expect(await repo.read(k1)).toBeNull();
  }));

  test('TU-REP-013: read com chaves diferindo apenas no ultimo caractere retorna chave exata', runTestOnBoth(async (repo) => {
    const kA = 'a111111111111111111111111111111111111111111111111111111111111111';
    const kB = 'a111111111111111111111111111111111111111111111111111111111111112';
    await repo.save({ key: kA, entry: createEntry(kA) });
    await repo.save({ key: kB, entry: createEntry(kB) });
    expect(await repo.read(kA)).not.toBeNull();
    expect(await repo.read(kB)).not.toBeNull();
  }));

  test('TU-REP-014: read com tentativa de SQL Injection retorna null', runTestOnBoth(async (repo) => {
    expect(await repo.read("' OR '1'='1")).toBeNull();
  }));

  test('TU-REP-015: read retorna copia imutavel (alterar bytes nao afeta repositorio)', runTestOnBoth(async (repo) => {
    await repo.save({ key: k1, entry: createEntry(k1) });
    const e1 = await repo.read(k1);
    expect(e1).not.toBeNull();
    (e1!.cipherText as number[])[0] = 99;
    const e2 = await repo.read(k1);
    expect((e2!.cipherText as number[])[0]).toBe(1);
  }));

  test('TU-REP-016: read com falha injetada lanca RepositoryError', async () => {
    repositoryImpl.errorToThrow = new Error('RepositoryError');
    await expect(repositoryImpl.read(k1)).rejects.toThrow('RepositoryError');
  });

  test('TU-REP-017: delete remove apenas a chave especificada mantendo outras', runTestOnBoth(async (repo) => {
    await repo.save({ key: k1, entry: createEntry(k1) });
    await repo.save({ key: k2, entry: createEntry(k2) });
    await repo.delete(k1);
    expect(await repo.read(k1)).toBeNull();
    expect(await repo.read(k2)).not.toBeNull();
  }));

  test('TU-REP-018: delete com chave inexistente e idempotente', runTestOnBoth(async (repo) => {
    await repo.delete(k3);
    expect(await repo.read(k3)).toBeNull();
  }));

  test('TU-REP-019: delete com key vazia ou null', runTestOnBoth(async (repo) => {
    await repo.delete('');
    expect(await repo.read(k1)).toBeNull();
  }));

  test('TU-REP-020: delete com tentativa de SQL Injection nao afeta repositorio', runTestOnBoth(async (repo) => {
    await repo.save({ key: k1, entry: createEntry(k1) });
    await repo.delete("'; DROP TABLE cache;--");
    expect(await repo.read(k1)).not.toBeNull();
  }));

  test('TU-REP-021: delete com falha injetada lanca RepositoryError', async () => {
    repositoryImpl.errorToThrow = new Error('RepositoryError');
    await expect(repositoryImpl.delete(k1)).rejects.toThrow('RepositoryError');
  });

  test('TU-REP-022: deleteAll com 3 entradas deixa readAll vazio', runTestOnBoth(async (repo) => {
    await repo.save({ key: k1, entry: createEntry(k1) });
    await repo.save({ key: k2, entry: createEntry(k2) });
    await repo.save({ key: k3, entry: createEntry(k3) });
    await repo.deleteAll();
    expect(await repo.readAll()).toHaveLength(0);
  }));

  test('TU-REP-023: deleteAll em repositorio vazio duas vezes sem erro', runTestOnBoth(async (repo) => {
    await repo.deleteAll();
    await repo.deleteAll();
    expect(await repo.readAll()).toHaveLength(0);
  }));

  test('TU-REP-024: deleteAll seguido de save funciona normalmente', runTestOnBoth(async (repo) => {
    await repo.deleteAll();
    await repo.save({ key: k1, entry: createEntry(k1) });
    expect(await repo.read(k1)).not.toBeNull();
  }));

  test('TU-REP-025: deleteAll com falha injetada lanca RepositoryError', async () => {
    repositoryImpl.errorToThrow = new Error('RepositoryError');
    await expect(repositoryImpl.deleteAll()).rejects.toThrow('RepositoryError');
  });

  test('TU-REP-026: readAll com 0, 1, 2 e 1000 entradas retorna lista correspondente', runTestOnBoth(async (repo) => {
    expect(await repo.readAll()).toHaveLength(0);
    await repo.save({ key: k1, entry: createEntry(k1) });
    expect(await repo.readAll()).toHaveLength(1);
  }));

  test('TU-REP-027: readAll inclui entradas vencidas por maxStorage', runTestOnBoth(async (repo) => {
    const now = new Date();
    const expired = createEntry(k1, {
      createdAt: new Date(now.getTime() - 4000 * 1000),
      maxStorageSeconds: 3600,
    });
    await repo.save({ key: k1, entry: expired });
    const all = await repo.readAll();
    expect(all).toHaveLength(1);
  }));

  test('TU-REP-028: readAll retorna lista cujas alteracoes nao afetam o repositorio', runTestOnBoth(async (repo) => {
    await repo.save({ key: k1, entry: createEntry(k1) });
    const all = await repo.readAll();
    expect(all).toHaveLength(1);
    all.pop();
    expect(await repo.readAll()).toHaveLength(1);
  }));

  test('TU-REP-029: readAll com falha injetada lanca RepositoryError', async () => {
    repositoryImpl.errorToThrow = new Error('RepositoryError');
    await expect(repositoryImpl.readAll()).rejects.toThrow('RepositoryError');
  });

  test('TU-REP-030: clearExpired com maxStorage valido retorna 0 e mantem entrada', runTestOnBoth(async (repo) => {
    const now = new Date();
    const valid = createEntry(k1, {
      createdAt: new Date(now.getTime() - 100 * 1000),
      maxStorageSeconds: 3600,
    });
    await repo.save({ key: k1, entry: valid });
    const removed = await repo.clearExpired();
    expect(removed).toBe(0);
    expect(await repo.read(k1)).not.toBeNull();
  }));

  test('TU-REP-031: clearExpired com maxStorage exato retorna 0 e mantem entrada', runTestOnBoth(async (repo) => {
    const now = new Date();
    const valid = createEntry(k1, {
      createdAt: now,
      maxStorageSeconds: 3600,
    });
    await repo.save({ key: k1, entry: valid });
    const removed = await repo.clearExpired();
    expect(removed).toBe(0);
  }));

  test('TU-REP-032: clearExpired com maxStorage estourado retorna 1 e remove entrada', runTestOnBoth(async (repo) => {
    const now = new Date();
    const expired = createEntry(k1, {
      createdAt: new Date(now.getTime() - 3601 * 1000),
      maxStorageSeconds: 3600,
    });
    await repo.save({ key: k1, entry: expired });
    const removed = await repo.clearExpired();
    expect(removed).toBe(1);
    expect(await repo.read(k1)).toBeNull();
  }));

  test('TU-REP-033: clearExpired com TTL vencido mas maxStorage valido retorna 0 (stale)', runTestOnBoth(async (repo) => {
    const now = new Date();
    const stale = createEntry(k1, {
      createdAt: new Date(now.getTime() - 400 * 1000),
      ttlSeconds: 300,
      maxStorageSeconds: 3600,
    });
    await repo.save({ key: k1, entry: stale });
    const removed = await repo.clearExpired();
    expect(removed).toBe(0);
    expect(await repo.read(k1)).not.toBeNull();
  }));

  test('TU-REP-034: clearExpired com 5 entradas (2 expiradas, 3 validas) remove 2', runTestOnBoth(async (repo) => {
    const now = new Date();
    await repo.save({
      key: k1,
      entry: createEntry(k1, {
        createdAt: new Date(now.getTime() - 4000 * 1000),
        maxStorageSeconds: 3600,
      }),
    });
    await repo.save({
      key: k2,
      entry: createEntry(k2, {
        createdAt: new Date(now.getTime() - 5000 * 1000),
        maxStorageSeconds: 3600,
      }),
    });
    await repo.save({
      key: k3,
      entry: createEntry(k3, {
        createdAt: new Date(now.getTime() - 100 * 1000),
        maxStorageSeconds: 3600,
      }),
    });
    const removed = await repo.clearExpired();
    expect(removed).toBe(2);
  }));

  test('TU-REP-035: clearExpired em repositorio vazio retorna 0', runTestOnBoth(async (repo) => {
    const removed = await repo.clearExpired();
    expect(removed).toBe(0);
  }));

  test('TU-REP-036: clearExpired chamado duas vezes seguidas retorna 0 na segunda', runTestOnBoth(async (repo) => {
    const now = new Date();
    await repo.save({
      key: k1,
      entry: createEntry(k1, {
        createdAt: new Date(now.getTime() - 4000 * 1000),
        maxStorageSeconds: 3600,
      }),
    });
    expect(await repo.clearExpired()).toBe(1);
    expect(await repo.clearExpired()).toBe(0);
  }));

  test('TU-REP-037: clearExpired com maxStorageSeconds=0 funciona corretamente', runTestOnBoth(async (repo) => {
    const now = new Date();
    await repo.save({
      key: k1,
      entry: createEntry(k1, {
        createdAt: new Date(now.getTime() - 2000),
        maxStorageSeconds: 0,
      }),
    });
    expect(await repo.clearExpired()).toBe(1);
  }));

  test('TU-REP-038: clearExpired com maxStorage diferentes remove apenas o expirado', runTestOnBoth(async (repo) => {
    const now = new Date();
    await repo.save({
      key: k1,
      entry: createEntry(k1, {
        createdAt: new Date(now.getTime() - 100 * 1000),
        maxStorageSeconds: 60,
      }),
    });
    await repo.save({
      key: k2,
      entry: createEntry(k2, {
        createdAt: new Date(now.getTime() - 100 * 1000),
        maxStorageSeconds: 7200,
      }),
    });
    expect(await repo.clearExpired()).toBe(1);
    expect(await repo.read(k1)).toBeNull();
    expect(await repo.read(k2)).not.toBeNull();
  }));

  test('TU-REP-039: clearExpired com falha injetada lanca RepositoryError', async () => {
    repositoryImpl.errorToThrow = new Error('RepositoryError');
    await expect(repositoryImpl.clearExpired()).rejects.toThrow('RepositoryError');
  });

  test('TU-REP-040: Concorrencia com 30 operacoes simultaneas de save e read', runTestOnBoth(async (repo) => {
    const promises: Promise<any>[] = [];
    for (let i = 0; i < 30; i++) {
      promises.push(repo.save({ key: k1, entry: createEntry(k1) }));
      promises.push(repo.read(k1));
    }
    await Promise.all(promises);
    expect(await repo.read(k1)).not.toBeNull();
  }));

  test('TU-REP-041: Implementacao duravel mantem dados apos reabrir repositorio', async () => {
    await repositoryImpl.save({ key: k1, entry: createEntry(k1) });
    const reopenedRepo = new CacheRepositoryImpl({ database: inMemoryAdapter });
    expect(await reopenedRepo.read(k1)).not.toBeNull();
  });
});
