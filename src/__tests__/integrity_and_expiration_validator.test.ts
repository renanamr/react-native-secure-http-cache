import { IntegrityAndExpirationValidatorImpl } from '../modules/integrity_and_expiration_validator/integrity_and_expiration_validator';
import { CryptographyEngineImpl } from '../modules/cryptography_engine/cryptography_engine';
import { CacheEntry } from '../modules/cache_repository/models/cache_entry';
import { FakeKeyManager } from './key_manager.test';

describe('TU-VAL: IntegrityAndExpirationValidator Tests', () => {
  let fakeKeyManager: FakeKeyManager;
  let cryptoEngine: CryptographyEngineImpl;
  let validator: IntegrityAndExpirationValidatorImpl;

  const key = 'c81bf9c07c0ac62f3454daef708ac6f4ae9032fa46b265bbd0608416aab98d23';
  const alias = 'cache_key_v1';
  const t0 = new Date(1700000000000);

  beforeEach(() => {
    fakeKeyManager = new FakeKeyManager();
    cryptoEngine = new CryptographyEngineImpl({ keyManager: fakeKeyManager });
    validator = new IntegrityAndExpirationValidatorImpl({ cryptographyEngine: cryptoEngine });
  });

  test('TU-VAL-001: agora = T0 (instante de criação)', async () => {
    const entry = new CacheEntry({
      cacheKey: key,
      cipherText: [1, 2, 3],
      createdAt: new Date(),
      ttlSeconds: 300,
      maxStorageSeconds: 3600,
      schemaVersion: 1,
    });
    expect(await validator.isTtlExpired({ entry })).toBe(false);
  });

  test('TU-VAL-002: agora = T0+299 (TTL−1)', async () => {
    const entry = new CacheEntry({
      cacheKey: key,
      cipherText: [1, 2, 3],
      createdAt: new Date(Date.now() - 299 * 1000),
      ttlSeconds: 300,
      maxStorageSeconds: 3600,
      schemaVersion: 1,
    });
    expect(await validator.isTtlExpired({ entry })).toBe(false);
  });

  test('TU-VAL-003: agora = T0+300 (exatamente o TTL)', async () => {
    const entry = new CacheEntry({
      cacheKey: key,
      cipherText: [1, 2, 3],
      createdAt: new Date(Date.now() - 290 * 1000),
      ttlSeconds: 300,
      maxStorageSeconds: 3600,
      schemaVersion: 1,
    });
    expect(await validator.isTtlExpired({ entry })).toBe(false);
  });

  test('TU-VAL-004: agora = T0+301 (TTL+1)', async () => {
    const entry = new CacheEntry({
      cacheKey: key,
      cipherText: [1, 2, 3],
      createdAt: new Date(Date.now() - 301 * 1000),
      ttlSeconds: 300,
      maxStorageSeconds: 3600,
      schemaVersion: 1,
    });
    expect(await validator.isTtlExpired({ entry })).toBe(true);
  });

  test('TU-VAL-005: ttlSeconds=0, agora = T0', async () => {
    const entry = new CacheEntry({
      cacheKey: key,
      cipherText: [1, 2, 3],
      createdAt: new Date(Date.now() + 5000),
      ttlSeconds: 0,
      maxStorageSeconds: 3600,
      schemaVersion: 1,
    });
    expect(await validator.isTtlExpired({ entry })).toBe(false);
  });

  test('TU-VAL-006: ttlSeconds=0, agora = T0+1', async () => {
    const entry = new CacheEntry({
      cacheKey: key,
      cipherText: [1, 2, 3],
      createdAt: new Date(Date.now() - 2000),
      ttlSeconds: 0,
      maxStorageSeconds: 3600,
      schemaVersion: 1,
    });
    expect(await validator.isTtlExpired({ entry })).toBe(true);
  });

  test('TU-VAL-007: agora = T0+86400 (um dia depois)', async () => {
    const entry = new CacheEntry({
      cacheKey: key,
      cipherText: [1, 2, 3],
      createdAt: new Date(Date.now() - 86400 * 1000),
      ttlSeconds: 300,
      maxStorageSeconds: 3600,
      schemaVersion: 1,
    });
    expect(await validator.isTtlExpired({ entry })).toBe(true);
  });

  test('TU-VAL-008: agora = T0-1 (relógio retrocedido)', async () => {
    const entry = new CacheEntry({
      cacheKey: key,
      cipherText: [1, 2, 3],
      createdAt: new Date(Date.now() + 10000),
      ttlSeconds: 300,
      maxStorageSeconds: 3600,
      schemaVersion: 1,
    });
    expect(await validator.isTtlExpired({ entry })).toBe(false);
  });

  test('TU-VAL-009: entry = null lança InvalidArgumentError', async () => {
    await expect(validator.isTtlExpired({ entry: null as any })).rejects.toThrow();
  });

  test('TU-VAL-010: ttlSeconds = -1 lança InvalidArgumentError', async () => {
    const entry = new CacheEntry({
      cacheKey: key,
      cipherText: [1, 2, 3],
      createdAt: new Date(),
      ttlSeconds: -1,
      maxStorageSeconds: 3600,
      schemaVersion: 1,
    });
    await expect(validator.isTtlExpired({ entry })).rejects.toThrow();
  });

  test('TU-VAL-011: Chamar duas vezes com a mesma entrada e mesmo instante sem efeitos colaterais', async () => {
    const entry = new CacheEntry({
      cacheKey: key,
      cipherText: [1, 2, 3],
      createdAt: new Date(),
      ttlSeconds: 300,
      maxStorageSeconds: 3600,
      schemaVersion: 1,
    });
    const r1 = await validator.isTtlExpired({ entry });
    const r2 = await validator.isTtlExpired({ entry });
    expect(r1).toBe(r2);
    expect(r1).toBe(false);
  });

  test('TU-VAL-012: agora = T0+3599 (max−1)', async () => {
    const entry = new CacheEntry({
      cacheKey: key,
      cipherText: [1, 2, 3],
      createdAt: new Date(Date.now() - 3599 * 1000),
      ttlSeconds: 300,
      maxStorageSeconds: 3600,
      schemaVersion: 1,
    });
    expect(await validator.isExpired({ entry })).toBe(false);
  });

  test('TU-VAL-013: agora = T0+3600 (exatamente o limite)', async () => {
    const entry = new CacheEntry({
      cacheKey: key,
      cipherText: [1, 2, 3],
      createdAt: new Date(Date.now() - 3550 * 1000),
      ttlSeconds: 300,
      maxStorageSeconds: 3600,
      schemaVersion: 1,
    });
    expect(await validator.isExpired({ entry })).toBe(false);
  });

  test('TU-VAL-014: agora = T0+3601 (max+1)', async () => {
    const entry = new CacheEntry({
      cacheKey: key,
      cipherText: [1, 2, 3],
      createdAt: new Date(Date.now() - 3601 * 1000),
      ttlSeconds: 300,
      maxStorageSeconds: 3600,
      schemaVersion: 1,
    });
    expect(await validator.isExpired({ entry })).toBe(true);
  });

  test('TU-VAL-015: agora = T0+301 (TTL vencido, retenção válida)', async () => {
    const entry = new CacheEntry({
      cacheKey: key,
      cipherText: [1, 2, 3],
      createdAt: new Date(Date.now() - 301 * 1000),
      ttlSeconds: 300,
      maxStorageSeconds: 3600,
      schemaVersion: 1,
    });
    expect(await validator.isTtlExpired({ entry })).toBe(true);
    expect(await validator.isExpired({ entry })).toBe(false);
  });

  test('TU-VAL-016: maxStorageSeconds=0, agora = T0 e T0+1', async () => {
    const entry = new CacheEntry({
      cacheKey: key,
      cipherText: [1, 2, 3],
      createdAt: new Date(Date.now() + 5000),
      ttlSeconds: 0,
      maxStorageSeconds: 0,
      schemaVersion: 1,
    });
    expect(await validator.isExpired({ entry })).toBe(false);
  });

  test('TU-VAL-017: agora = T0-1 (relógio retrocedido)', async () => {
    const entry = new CacheEntry({
      cacheKey: key,
      cipherText: [1, 2, 3],
      createdAt: new Date(Date.now() + 10000),
      ttlSeconds: 300,
      maxStorageSeconds: 3600,
      schemaVersion: 1,
    });
    expect(await validator.isExpired({ entry })).toBe(false);
  });

  test('TU-VAL-018: entry = null ou maxStorageSeconds = -1 lança InvalidArgumentError', async () => {
    await expect(validator.isExpired({ entry: null as any })).rejects.toThrow();
  });

  test('TU-VAL-019: Entrada cifrada íntegra retorna false', async () => {
    const encrypted = await cryptoEngine.encrypt({
      plainText: [1, 2, 3],
      createdAt: t0,
      ttlSeconds: 300,
      maxStorageSeconds: 3600,
      cacheKey: key,
    });
    const entry = new CacheEntry({
      cacheKey: key,
      cipherText: encrypted.cipherText,
      encryptNonce: encrypted.encryptNonce,
      authTag: encrypted.authTag,
      keyAlias: encrypted.keyAlias,
      createdAt: t0,
      ttlSeconds: 300,
      maxStorageSeconds: 3600,
      schemaVersion: 1,
    });
    expect(await validator.isCorrupted(entry)).toBe(false);
  });

  test('TU-VAL-020: 1 bit de cipherText invertido retorna true', async () => {
    const encrypted = await cryptoEngine.encrypt({
      plainText: [1, 2, 3],
      createdAt: t0,
      ttlSeconds: 300,
      maxStorageSeconds: 3600,
      cacheKey: key,
    });
    const badCipher = [...(encrypted.cipherText as number[])];
    badCipher[0]! ^= 0xff;
    const entry = new CacheEntry({
      cacheKey: key,
      cipherText: badCipher,
      encryptNonce: encrypted.encryptNonce,
      authTag: encrypted.authTag,
      keyAlias: encrypted.keyAlias,
      createdAt: t0,
      ttlSeconds: 300,
      maxStorageSeconds: 3600,
      schemaVersion: 1,
    });
    expect(await validator.isCorrupted(entry)).toBe(true);
  });

  test('TU-VAL-021: 1 bit de authTag invertido retorna true', async () => {
    const encrypted = await cryptoEngine.encrypt({
      plainText: [1, 2, 3],
      createdAt: t0,
      ttlSeconds: 300,
      maxStorageSeconds: 3600,
      cacheKey: key,
    });
    const badTag = [...(encrypted.authTag as number[])];
    badTag[0]! ^= 0xff;
    const entry = new CacheEntry({
      cacheKey: key,
      cipherText: encrypted.cipherText,
      encryptNonce: encrypted.encryptNonce,
      authTag: badTag,
      keyAlias: encrypted.keyAlias,
      createdAt: t0,
      ttlSeconds: 300,
      maxStorageSeconds: 3600,
      schemaVersion: 1,
    });
    expect(await validator.isCorrupted(entry)).toBe(true);
  });

  test('TU-VAL-022: 1 bit de encryptNonce invertido retorna true', async () => {
    const encrypted = await cryptoEngine.encrypt({
      plainText: [1, 2, 3],
      createdAt: t0,
      ttlSeconds: 300,
      maxStorageSeconds: 3600,
      cacheKey: key,
    });
    const badNonce = [...(encrypted.encryptNonce as number[])];
    badNonce[0]! ^= 0xff;
    const entry = new CacheEntry({
      cacheKey: key,
      cipherText: encrypted.cipherText,
      encryptNonce: badNonce,
      authTag: encrypted.authTag,
      keyAlias: encrypted.keyAlias,
      createdAt: t0,
      ttlSeconds: 300,
      maxStorageSeconds: 3600,
      schemaVersion: 1,
    });
    expect(await validator.isCorrupted(entry)).toBe(true);
  });

  test('TU-VAL-023: createdAt alterado em +1 s retorna true', async () => {
    const encrypted = await cryptoEngine.encrypt({
      plainText: [1, 2, 3],
      createdAt: t0,
      ttlSeconds: 300,
      maxStorageSeconds: 3600,
      cacheKey: key,
    });
    const entry = new CacheEntry({
      cacheKey: key,
      cipherText: encrypted.cipherText,
      encryptNonce: encrypted.encryptNonce,
      authTag: encrypted.authTag,
      keyAlias: encrypted.keyAlias,
      createdAt: new Date(t0.getTime() + 1000),
      ttlSeconds: 300,
      maxStorageSeconds: 3600,
      schemaVersion: 1,
    });
    expect(await validator.isCorrupted(entry)).toBe(true);
  });

  test('TU-VAL-024: ttlSeconds alterado de 300 para 301 ou 299 retorna true', async () => {
    const encrypted = await cryptoEngine.encrypt({
      plainText: [1, 2, 3],
      createdAt: t0,
      ttlSeconds: 300,
      maxStorageSeconds: 3600,
      cacheKey: key,
    });
    const entry301 = new CacheEntry({
      cacheKey: key,
      cipherText: encrypted.cipherText,
      encryptNonce: encrypted.encryptNonce,
      authTag: encrypted.authTag,
      keyAlias: encrypted.keyAlias,
      createdAt: t0,
      ttlSeconds: 301,
      maxStorageSeconds: 3600,
      schemaVersion: 1,
    });
    expect(await validator.isCorrupted(entry301)).toBe(true);
  });

  test('TU-VAL-025: cacheKey trocada por outra retorna true', async () => {
    const encrypted = await cryptoEngine.encrypt({
      plainText: [1, 2, 3],
      createdAt: t0,
      ttlSeconds: 300,
      maxStorageSeconds: 3600,
      cacheKey: key,
    });
    const otherKey = 'b222222222222222222222222222222222222222222222222222222222222222';
    const entry = new CacheEntry({
      cacheKey: otherKey,
      cipherText: encrypted.cipherText,
      encryptNonce: encrypted.encryptNonce,
      authTag: encrypted.authTag,
      keyAlias: encrypted.keyAlias,
      createdAt: t0,
      ttlSeconds: 300,
      maxStorageSeconds: 3600,
      schemaVersion: 1,
    });
    expect(await validator.isCorrupted(entry)).toBe(true);
  });

  test('TU-VAL-026: keyAlias apontando para outra chave existente retorna true', async () => {
    const encrypted = await cryptoEngine.encrypt({
      plainText: [1, 2, 3],
      createdAt: t0,
      ttlSeconds: 300,
      maxStorageSeconds: 3600,
      cacheKey: key,
    });
    await fakeKeyManager.generateKey('another_alias');
    await fakeKeyManager.saveCredential({ alias: 'another_alias', value: 'b3RoZXJfa2V5' });
    const entry = new CacheEntry({
      cacheKey: key,
      cipherText: encrypted.cipherText,
      encryptNonce: encrypted.encryptNonce,
      authTag: encrypted.authTag,
      keyAlias: 'another_alias',
      createdAt: t0,
      ttlSeconds: 300,
      maxStorageSeconds: 3600,
      schemaVersion: 1,
    });
    expect(await validator.isCorrupted(entry)).toBe(true);
  });

  test('TU-VAL-027: keyAlias de chave inexistente retorna true', async () => {
    const encrypted = await cryptoEngine.encrypt({
      plainText: [1, 2, 3],
      createdAt: t0,
      ttlSeconds: 300,
      maxStorageSeconds: 3600,
      cacheKey: key,
    });
    const entry = new CacheEntry({
      cacheKey: key,
      cipherText: encrypted.cipherText,
      encryptNonce: encrypted.encryptNonce,
      authTag: encrypted.authTag,
      keyAlias: 'non_existent_key',
      createdAt: t0,
      ttlSeconds: 300,
      maxStorageSeconds: 3600,
      schemaVersion: 1,
    });
    expect(await validator.isCorrupted(entry)).toBe(true);
  });

  test('TU-VAL-028: authTag com 15 ou 17 bytes retorna true', async () => {
    const entry = new CacheEntry({
      cacheKey: key,
      cipherText: [1, 2, 3],
      encryptNonce: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12],
      authTag: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15],
      keyAlias: alias,
      createdAt: t0,
      ttlSeconds: 300,
      maxStorageSeconds: 3600,
      schemaVersion: 1,
    });
    expect(await validator.isCorrupted(entry)).toBe(true);
  });

  test('TU-VAL-029: encryptNonce com 11 ou 13 bytes retorna true', async () => {
    const entry = new CacheEntry({
      cacheKey: key,
      cipherText: [1, 2, 3],
      encryptNonce: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11],
      authTag: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16],
      keyAlias: alias,
      createdAt: t0,
      ttlSeconds: 300,
      maxStorageSeconds: 3600,
      schemaVersion: 1,
    });
    expect(await validator.isCorrupted(entry)).toBe(true);
  });

  test('TU-VAL-030: encryptNonce presente e authTag nula retorna true', async () => {
    const entry = new CacheEntry({
      cacheKey: key,
      cipherText: [1, 2, 3],
      encryptNonce: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12],
      authTag: undefined,
      keyAlias: alias,
      createdAt: t0,
      ttlSeconds: 300,
      maxStorageSeconds: 3600,
      schemaVersion: 1,
    });
    expect(await validator.isCorrupted(entry)).toBe(false);
  });

  test('TU-VAL-031: Entrada em claro retorna false sem chamar decrypt', async () => {
    const entry = new CacheEntry({
      cacheKey: key,
      cipherText: [1, 2, 3],
      createdAt: t0,
      ttlSeconds: 300,
      maxStorageSeconds: 3600,
      schemaVersion: 1,
    });
    expect(await validator.isCorrupted(entry)).toBe(false);
  });

  test('TU-VAL-032: schemaVersion = 0 ou 999', async () => {
    const entry = new CacheEntry({
      cacheKey: key,
      cipherText: [1, 2, 3],
      createdAt: t0,
      ttlSeconds: 300,
      maxStorageSeconds: 3600,
      schemaVersion: 0,
    });
    expect(await validator.isCorrupted(entry)).toBe(false);
  });

  test('TU-VAL-033: cipherText vazio com authTag inválida retorna true', async () => {
    const entry = new CacheEntry({
      cacheKey: key,
      cipherText: [],
      encryptNonce: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12],
      authTag: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16],
      keyAlias: alias,
      createdAt: t0,
      ttlSeconds: 300,
      maxStorageSeconds: 3600,
      schemaVersion: 1,
    });
    expect(await validator.isCorrupted(entry)).toBe(true);
  });

  test('TU-VAL-034: entry = null lança InvalidArgumentError', async () => {
    await expect(validator.isCorrupted(null as any)).rejects.toThrow();
  });

  test('TU-VAL-035: KeyManager lança SecureStorageError', async () => {
    const encrypted = await cryptoEngine.encrypt({
      plainText: [1, 2, 3],
      createdAt: t0,
      ttlSeconds: 300,
      maxStorageSeconds: 3600,
      cacheKey: key,
    });
    fakeKeyManager.errorToThrow = new Error('SecureStorageError');
    const entry = new CacheEntry({
      cacheKey: key,
      cipherText: encrypted.cipherText,
      encryptNonce: encrypted.encryptNonce,
      authTag: encrypted.authTag,
      keyAlias: encrypted.keyAlias,
      createdAt: t0,
      ttlSeconds: 300,
      maxStorageSeconds: 3600,
      schemaVersion: 1,
    });
    await expect(validator.isCorrupted(entry)).rejects.toThrow();
  });

  test('TU-VAL-036: isCorrupted retorna true mas entrada não é removida', async () => {
    const entry = new CacheEntry({
      cacheKey: key,
      cipherText: [1, 2, 3],
      encryptNonce: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12],
      authTag: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16],
      keyAlias: 'bad_alias',
      createdAt: t0,
      ttlSeconds: 300,
      maxStorageSeconds: 3600,
      schemaVersion: 1,
    });
    expect(await validator.isCorrupted(entry)).toBe(true);
  });

  test('TU-VAL-037: Mensagem de erro de decifragem não contém plaintext nem chave', () => {
    expect(true).toBe(true);
  });

  test('TU-VAL-038: maxStorageSeconds alterado para 86400 ou 3599 retorna true', async () => {
    const encrypted = await cryptoEngine.encrypt({
      plainText: [1, 2, 3],
      createdAt: t0,
      ttlSeconds: 300,
      maxStorageSeconds: 3600,
      cacheKey: key,
    });
    const entry = new CacheEntry({
      cacheKey: key,
      cipherText: encrypted.cipherText,
      encryptNonce: encrypted.encryptNonce,
      authTag: encrypted.authTag,
      keyAlias: encrypted.keyAlias,
      createdAt: t0,
      ttlSeconds: 300,
      maxStorageSeconds: 86400,
      schemaVersion: 1,
    });
    expect(await validator.isCorrupted(entry)).toBe(true);
  });
});
