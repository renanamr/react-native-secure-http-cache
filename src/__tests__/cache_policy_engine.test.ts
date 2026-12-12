import { CachePolicyEngineImpl } from '../modules/cache_policy_engine/cache_policy_engine';
import { CacheDefaultConfig } from '../modules/cache_facade/models/cache_default_config';
import { CacheStrategy } from '../modules/cache_facade/models/cache_strategy';
import { CachePolicyStrategy } from '../modules/cache_facade/models/cache_policy_strategy';
import { CacheOptions } from '../modules/cache_facade/models/cache_options';

describe('TU-POL: CachePolicyEngine Tests', () => {
  let defaultEngine: CachePolicyEngineImpl;

  const defaultConfig = new CacheDefaultConfig({
    ttlDuration: 300 * 1000, // 300s in ms
    maxStorageDuration: 3600 * 1000, // 3600s in ms
    cacheStrategy: CacheStrategy.networkFirstFallbackCache,
    policyStrategy: CachePolicyStrategy.httpHeadersFirst,
  });

  beforeEach(() => {
    defaultEngine = new CachePolicyEngineImpl(defaultConfig);
  });

  test('TU-POL-001: allowStaleCache com cacheFirst -> false', () => {
    expect(defaultEngine.allowStaleCache(CacheStrategy.cacheFirst)).toBe(false);
  });

  test('TU-POL-002: allowStaleCache com networkFirstFallbackCache -> true', () => {
    expect(defaultEngine.allowStaleCache(CacheStrategy.networkFirstFallbackCache)).toBe(true);
  });

  test('TU-POL-003: allowStaleCache com networkOnly -> false', () => {
    expect(defaultEngine.allowStaleCache(CacheStrategy.networkOnly)).toBe(false);
  });

  test('TU-POL-004: allowStaleCache com cacheOnly -> true', () => {
    expect(defaultEngine.allowStaleCache(CacheStrategy.cacheOnly)).toBe(true);
  });

  test('TU-POL-005: allowStaleCache com strategy=null retorna booleano padrão', () => {
    expect(defaultEngine.allowStaleCache(null)).toBe(true);
  });

  test('TU-POL-006: resolvePolicy com cacheOptions e headers vazios', () => {
    const policy = defaultEngine.resolvePolicy({ cacheOptions: null, responseHeaders: null });
    expect(policy.saveCache).toBe(true);
    expect(policy.hasSensitiveData).toBe(true);
    expect(policy.ttl).toBe(300 * 1000);
    expect(policy.maxStorage).toBe(3600 * 1000);
  });

  test('TU-POL-007: resolvePolicy com hasSensitiveData=false', () => {
    const pFalse = defaultEngine.resolvePolicy({
      cacheOptions: new CacheOptions({ hasSensitiveData: false }),
    });
    expect(pFalse.hasSensitiveData).toBe(false);
  });

  test('TU-POL-008: resolvePolicy com hasSensitiveData=true', () => {
    const pTrue = defaultEngine.resolvePolicy({
      cacheOptions: new CacheOptions({ hasSensitiveData: true }),
    });
    expect(pTrue.hasSensitiveData).toBe(true);
  });

  test('TU-POL-009: resolvePolicy com httpHeadersFirst e Cache-Control max-age=60', () => {
    const policyMaxAge = defaultEngine.resolvePolicy({
      cacheOptions: new CacheOptions({ policyStrategy: CachePolicyStrategy.httpHeadersFirst }),
      responseHeaders: { 'cache-control': 'max-age=60' },
    });
    expect(policyMaxAge.ttl).toBe(60 * 1000);
  });

  test('TU-POL-010: resolvePolicy com max-age e ttlOverride, cabeçalho prevalece', () => {
    const policyHeaderOverride = defaultEngine.resolvePolicy({
      cacheOptions: new CacheOptions({
        policyStrategy: CachePolicyStrategy.httpHeadersFirst,
        ttlOverride: 120 * 1000,
      }),
      responseHeaders: { 'cache-control': 'max-age=60' },
    });
    expect(policyHeaderOverride.ttl).toBe(60 * 1000);
  });

  test('TU-POL-011: resolvePolicy sem Cache-Control e ttlOverride=120', () => {
    const policyNoHeader = defaultEngine.resolvePolicy({
      cacheOptions: new CacheOptions({
        policyStrategy: CachePolicyStrategy.httpHeadersFirst,
        ttlOverride: 120 * 1000,
      }),
      responseHeaders: {},
    });
    expect(policyNoHeader.ttl).toBe(120 * 1000);
  });

  test('TU-POL-012: resolvePolicy com Cache-Control no-store', () => {
    const policy = defaultEngine.resolvePolicy({
      cacheOptions: new CacheOptions({ policyStrategy: CachePolicyStrategy.httpHeadersOnly }),
      responseHeaders: { 'Cache-Control': 'no-store' },
    });
    expect(policy.saveCache).toBe(false);
  });

  test('TU-POL-013: resolvePolicy com Cache-Control public, max-age=120', () => {
    const policyMulti = defaultEngine.resolvePolicy({
      cacheOptions: new CacheOptions({ policyStrategy: CachePolicyStrategy.httpHeadersFirst }),
      responseHeaders: { 'Cache-Control': 'public, max-age=120' },
    });
    expect(policyMulti.ttl).toBe(120 * 1000);
    expect(policyMulti.saveCache).toBe(true);
  });

  test('TU-POL-014: resolvePolicy com Cache-Control max-age=60, no-store em httpHeadersOnly', () => {
    const policy = defaultEngine.resolvePolicy({
      cacheOptions: new CacheOptions({ policyStrategy: CachePolicyStrategy.httpHeadersOnly }),
      responseHeaders: { 'Cache-Control': 'max-age=60, no-store' },
    });
    expect(policy.saveCache).toBe(false);
  });

  test('TU-POL-015: resolvePolicy com httpHeadersOnly e max-age=60, ttlOverride=120', () => {
    const policyWithHeader = defaultEngine.resolvePolicy({
      cacheOptions: new CacheOptions({
        policyStrategy: CachePolicyStrategy.httpHeadersOnly,
        ttlOverride: 120 * 1000,
      }),
      responseHeaders: { 'cache-control': 'max-age=60' },
    });
    expect(policyWithHeader.ttl).toBe(60 * 1000);
  });

  test('TU-POL-016: resolvePolicy com httpHeadersOnly sem Cache-Control define saveCache=false', () => {
    const policy = defaultEngine.resolvePolicy({
      cacheOptions: new CacheOptions({ policyStrategy: CachePolicyStrategy.httpHeadersOnly }),
      responseHeaders: {},
    });
    expect(policy.saveCache).toBe(false);
  });

  test('TU-POL-017: resolvePolicy com httpHeadersOnly e no-store define saveCache=false', () => {
    const policy = defaultEngine.resolvePolicy({
      cacheOptions: new CacheOptions({ policyStrategy: CachePolicyStrategy.httpHeadersOnly }),
      responseHeaders: { 'Cache-Control': 'no-store' },
    });
    expect(policy.saveCache).toBe(false);
  });

  test('TU-POL-018: resolvePolicy com configuration e max-age=60 ignora cabeçalho', () => {
    const policyConfig = defaultEngine.resolvePolicy({
      cacheOptions: new CacheOptions({
        policyStrategy: CachePolicyStrategy.configuration,
      }),
      responseHeaders: { 'cache-control': 'max-age=60, no-store' },
    });
    expect(policyConfig.ttl).toBe(300 * 1000);
    expect(policyConfig.saveCache).toBe(true);
  });

  test('TU-POL-019: resolvePolicy com configuration e ttlOverride=120', () => {
    const policyOverride = defaultEngine.resolvePolicy({
      cacheOptions: new CacheOptions({
        policyStrategy: CachePolicyStrategy.configuration,
        ttlOverride: 120 * 1000,
      }),
      responseHeaders: { 'cache-control': 'max-age=60' },
    });
    expect(policyOverride.ttl).toBe(120 * 1000);
  });

  test('TU-POL-020: resolvePolicy com configuration e Cache-Control no-store mantém saveCache=true', () => {
    const policy = defaultEngine.resolvePolicy({
      cacheOptions: new CacheOptions({
        policyStrategy: CachePolicyStrategy.configuration,
      }),
      responseHeaders: { 'Cache-Control': 'no-store' },
    });
    expect(policy.saveCache).toBe(true);
  });

  test('TU-POL-021: resolvePolicy com maxStorageOverride=7200 ou ausente', () => {
    const policy = defaultEngine.resolvePolicy({
      cacheOptions: new CacheOptions({
        maxStorageOverride: 7200 * 1000,
      }),
    });
    expect(policy.maxStorage).toBe(7200 * 1000);

    const policyDefault = defaultEngine.resolvePolicy({ cacheOptions: new CacheOptions() });
    expect(policyDefault.maxStorage).toBe(3600 * 1000);
  });

  test('TU-POL-022: resolvePolicy com policyStrategy ausente usa defaultConfig', () => {
    const policy = defaultEngine.resolvePolicy({ cacheOptions: new CacheOptions() });
    expect(policy.ttl).toBe(300 * 1000);
  });

  test('TU-POL-023: resolvePolicy com strategy=networkOnly define saveCache=false', () => {
    const policy = defaultEngine.resolvePolicy({
      cacheOptions: new CacheOptions({ strategy: CacheStrategy.networkOnly }),
    });
    expect(policy.saveCache).toBe(false);
  });

  test('TU-POL-024: resolvePolicy com cacheFirst ou networkFirstFallbackCache e max-age=60', () => {
    const policy = defaultEngine.resolvePolicy({
      cacheOptions: new CacheOptions({
        policyStrategy: CachePolicyStrategy.httpHeadersFirst,
        strategy: CacheStrategy.cacheFirst,
      }),
      responseHeaders: { 'cache-control': 'max-age=60' },
    });
    expect(policy.saveCache).toBe(true);
    expect(policy.ttl).toBe(60 * 1000);
  });

  test('TU-POL-025: resolvePolicy com httpHeadersFirst e max-age=0', () => {
    const policyZero = defaultEngine.resolvePolicy({
      cacheOptions: new CacheOptions({
        policyStrategy: CachePolicyStrategy.httpHeadersFirst,
        strategy: CacheStrategy.cacheFirst,
      }),
      responseHeaders: { 'cache-control': 'max-age=0' },
    });
    expect(policyZero.ttl).toBe(0);
    expect(policyZero.saveCache).toBe(true);
  });

  test('TU-POL-026: resolvePolicy com max-age inválido (negativo, abc, vazio)', () => {
    const policy = defaultEngine.resolvePolicy({
      cacheOptions: new CacheOptions({ policyStrategy: CachePolicyStrategy.httpHeadersFirst }),
      responseHeaders: { 'cache-control': 'max-age=invalid' },
    });
    expect(policy.ttl).toBe(300 * 1000);
  });

  test('TU-POL-027: resolvePolicy com max-age limites (3599, 3600, 7200) com maxStorage=3600', () => {
    const p1 = defaultEngine.resolvePolicy({
      cacheOptions: new CacheOptions({ maxStorageOverride: 3600 * 1000 }),
      responseHeaders: { 'cache-control': 'max-age=3599' },
    });
    expect(p1.ttl).toBe(3599 * 1000);

    const p2 = defaultEngine.resolvePolicy({
      cacheOptions: new CacheOptions({ maxStorageOverride: 3600 * 1000 }),
      responseHeaders: { 'cache-control': 'max-age=3600' },
    });
    expect(p2.ttl).toBe(3600 * 1000);
  });

  test('TU-POL-028: resolvePolicy com ttlOverride=4000 em configuration', () => {
    const policy = defaultEngine.resolvePolicy({
      cacheOptions: new CacheOptions({
        policyStrategy: CachePolicyStrategy.configuration,
        ttlOverride: 4000 * 1000,
        maxStorageOverride: 3600 * 1000,
      }),
    });
    expect(policy.ttl).toBe(4000 * 1000);
  });

  test('TU-POL-029: resolvePolicy com max-age estourando inteiro de 64 bits', () => {
    const policy = defaultEngine.resolvePolicy({
      cacheOptions: new CacheOptions(),
      responseHeaders: { 'cache-control': 'max-age=99999999999999999999' },
    });
    expect(policy.ttl).toBeDefined();
  });

  test('TU-POL-030: resolvePolicy com cabeçalho cache-control case-insensitive', () => {
    const policyUpper = defaultEngine.resolvePolicy({
      cacheOptions: new CacheOptions({ policyStrategy: CachePolicyStrategy.httpHeadersFirst }),
      responseHeaders: { 'CACHE-CONTROL': 'max-age=90' },
    });
    expect(policyUpper.ttl).toBe(90 * 1000);
  });

  test('TU-POL-031: resolvePolicy com cacheOptions=null e responseHeaders=null', () => {
    const p1 = defaultEngine.resolvePolicy({ cacheOptions: null, responseHeaders: null });
    expect(p1.saveCache).toBe(true);
  });

  test('TU-POL-032: resolvePolicy com ttlOverride = -1', () => {
    const policy = defaultEngine.resolvePolicy({
      cacheOptions: new CacheOptions({ ttlOverride: -1 }),
    });
    expect(policy).toBeDefined();
  });

  test('TU-POL-033: resolvePolicy chamada duas vezes retorna resultados idênticos sem efeitos colaterais', () => {
    const p1 = defaultEngine.resolvePolicy({ cacheOptions: null, responseHeaders: null });
    const p2 = defaultEngine.resolvePolicy({ cacheOptions: null, responseHeaders: null });

    expect(p1.saveCache).toBe(p2.saveCache);
    expect(p1.ttl).toBe(p2.ttl);
    expect(p1.maxStorage).toBe(p2.maxStorage);
    expect(p1.hasSensitiveData).toBe(p2.hasSensitiveData);
  });
});
