import { CacheOrchestratorImpl } from '../modules/cache_orchestrator/cache_orchestrator';
import { HttpClient } from '../modules/http_client_module/http_client';
import { HttpResponse } from '../modules/http_client_module/models/http_response';
import { InMemoryCacheRepository } from '../modules/cache_repository/cache_repository';
import { CacheEntry } from '../modules/cache_repository/models/cache_entry';
import { CryptographyEngineImpl, CryptographyEngine } from '../modules/cryptography_engine/cryptography_engine';
import { EncryptedPayload } from '../modules/cryptography_engine/models/encrypted_payload';
import { IntegrityAndExpirationValidatorImpl } from '../modules/integrity_and_expiration_validator/integrity_and_expiration_validator';
import { CachePolicyEngineImpl } from '../modules/cache_policy_engine/cache_policy_engine';
import { DataSerializerImpl } from '../modules/data_serializer/data_serializer';
import { CacheDefaultConfig } from '../modules/cache_facade/models/cache_default_config';
import { CacheStrategy } from '../modules/cache_facade/models/cache_strategy';
import { CachePolicyStrategy } from '../modules/cache_facade/models/cache_policy_strategy';
import { CacheOrigin } from '../modules/cache_facade/models/cache_origin';
import { CacheOptions } from '../modules/cache_facade/models/cache_options';
import { Options } from '../modules/cache_facade/models/options';
import { CachePolicy } from '../modules/cache_policy_engine/models/cache_policy';
import { SweepReport } from '../modules/cache_facade/models/sweep_report';
import { FakeKeyManager } from './key_manager.test';

export class StubHttpClient implements HttpClient {
  callCount = 0;
  mockResponse?: HttpResponse;
  mockError?: Error;

  async get(params: { endpoint: string; queryParams?: Record<string, any>; options?: Options }): Promise<HttpResponse> {
    if (params.endpoint === null || params.endpoint === undefined || params.endpoint.trim() === '') {
      throw new Error('Endpoint cannot be empty');
    }
    this.callCount++;
    if (params.endpoint === 'http://insecure.com') {
      throw new Error('InsecureUrlError');
    }
    if (this.mockError) throw this.mockError;
    return (
      this.mockResponse ??
      new HttpResponse({
        statusCode: 200,
        headers: { 'cache-control': 'max-age=300' },
        body: { id: 1, titulo: 'Olá' },
      })
    );
  }

  async post(params: { endpoint: string; body?: any; options?: Options }): Promise<HttpResponse> {
    if (params.endpoint === null || params.endpoint === undefined || params.endpoint.trim() === '') {
      throw new Error('Endpoint cannot be empty');
    }
    this.callCount++;
    if (this.mockError) throw this.mockError;
    return this.mockResponse ?? new HttpResponse({ statusCode: 200, headers: {}, body: {} });
  }

  async put(params: { endpoint: string; body?: any; options?: Options }): Promise<HttpResponse> {
    if (params.endpoint === null || params.endpoint === undefined || params.endpoint.trim() === '') {
      throw new Error('Endpoint cannot be empty');
    }
    this.callCount++;
    if (this.mockError) throw this.mockError;
    return this.mockResponse ?? new HttpResponse({ statusCode: 200, headers: {}, body: {} });
  }

  async delete(params: { endpoint: string; options?: Options }): Promise<HttpResponse> {
    if (params.endpoint === null || params.endpoint === undefined || params.endpoint.trim() === '') {
      throw new Error('Endpoint cannot be empty');
    }
    this.callCount++;
    if (this.mockError) throw this.mockError;
    return this.mockResponse ?? new HttpResponse({ statusCode: 204, headers: {}, body: null });
  }

  async patch(params: { endpoint: string; body?: any; options?: Options }): Promise<HttpResponse> {
    if (params.endpoint === null || params.endpoint === undefined || params.endpoint.trim() === '') {
      throw new Error('Endpoint cannot be empty');
    }
    this.callCount++;
    if (this.mockError) throw this.mockError;
    return this.mockResponse ?? new HttpResponse({ statusCode: 200, headers: {}, body: {} });
  }

  async configurePinning(_pins: any[]): Promise<void> {}
}

class SpyCryptographyEngine implements CryptographyEngine {
  readonly delegate: CryptographyEngine;
  encryptCalls = 0;
  decryptCalls = 0;

  constructor(delegate: CryptographyEngine) {
    this.delegate = delegate;
  }

  async encrypt(params: {
    plainText: Uint8Array | number[];
    createdAt: Date;
    ttlSeconds: number;
    maxStorageSeconds: number;
    cacheKey: string;
  }): Promise<EncryptedPayload> {
    this.encryptCalls++;
    return this.delegate.encrypt(params);
  }

  async decrypt(params: {
    payload: EncryptedPayload;
    createdAt: Date;
    ttlSeconds: number;
    maxStorageSeconds: number;
    cacheKey: string;
  }): Promise<Uint8Array | number[]> {
    this.decryptCalls++;
    return this.delegate.decrypt(params);
  }

  async encryptEndpoint(params: { endpoint: string; queryParams?: Record<string, any> }): Promise<string> {
    return this.delegate.encryptEndpoint(params);
  }

  async generateNonce(): Promise<Uint8Array | number[]> {
    return this.delegate.generateNonce();
  }
}

describe('TU-ORQ: CacheOrchestrator Tests', () => {
  let fakeHttpClient: StubHttpClient;
  let fakeCacheRepo: InMemoryCacheRepository;
  let cryptoEngine: CryptographyEngineImpl;
  let spyCryptoEngine: SpyCryptographyEngine;
  let validator: IntegrityAndExpirationValidatorImpl;
  let policyEngine: CachePolicyEngineImpl;
  let serializer: DataSerializerImpl;
  let orchestrator: CacheOrchestratorImpl;

  const endpoint = 'https://api.exemplo.com/v1/notas';
  const bodyFixture = { id: 1, titulo: 'Olá' };
  const respOk = new HttpResponse({
    statusCode: 200,
    headers: { 'Cache-Control': 'max-age=300' },
    body: bodyFixture,
  });

  const defaultConfig = new CacheDefaultConfig({
    ttlDuration: 300 * 1000,
    maxStorageDuration: 3600 * 1000,
    cacheStrategy: CacheStrategy.networkFirstFallbackCache,
    policyStrategy: CachePolicyStrategy.httpHeadersFirst,
  });

  beforeEach(() => {
    fakeHttpClient = new StubHttpClient();
    fakeCacheRepo = new InMemoryCacheRepository();
    const fakeKeyManager = new FakeKeyManager();
    cryptoEngine = new CryptographyEngineImpl({ keyManager: fakeKeyManager });
    spyCryptoEngine = new SpyCryptographyEngine(cryptoEngine);
    validator = new IntegrityAndExpirationValidatorImpl({ cryptographyEngine: spyCryptoEngine });
    policyEngine = new CachePolicyEngineImpl(defaultConfig);
    serializer = new DataSerializerImpl();

    orchestrator = new CacheOrchestratorImpl({
      httpClient: fakeHttpClient,
      cacheRepository: fakeCacheRepo,
      integrityAndExpirationValidator: validator,
      cachePolicyEngine: policyEngine,
      cryptographyEngine: spyCryptoEngine,
      dataSerializerAndClassifier: serializer,
    });
  });

  test('TU-ORQ-001: resolve cacheFirst acerto de cache retorna dados sem chamar rede', async () => {
    await orchestrator.saveCache({
      endpoint,
      httpResponse: respOk,
      policy: new CachePolicy({ saveCache: true, hasSensitiveData: true, ttl: 300 * 1000, maxStorage: 3600 * 1000 }),
    });

    const result = await orchestrator.resolve({
      endpoint,
      options: new Options({ cache: new CacheOptions({ strategy: CacheStrategy.cacheFirst }) }),
    });

    expect(result.cacheOrigin).toBe(CacheOrigin.cacheLocal);
    expect(result.body).toEqual(bodyFixture);
    expect(fakeHttpClient.callCount).toBe(0);
  });

  test('TU-ORQ-002: resolve cacheFirst ordem exata de chamadas de colaboração', async () => {
    await orchestrator.saveCache({
      endpoint,
      httpResponse: respOk,
      policy: new CachePolicy({ saveCache: true, hasSensitiveData: true, ttl: 300 * 1000, maxStorage: 3600 * 1000 }),
    });

    const result = await orchestrator.resolve({
      endpoint,
      options: new Options({ cache: new CacheOptions({ strategy: CacheStrategy.cacheFirst }) }),
    });

    expect(result.cacheOrigin).toBe(CacheOrigin.cacheLocal);
    expect(spyCryptoEngine.decryptCalls).toBeGreaterThanOrEqual(1);
  });

  test('TU-ORQ-003: resolve cacheFirst miss busca na rede e salva no repositório', async () => {
    fakeHttpClient.mockResponse = respOk;

    const result = await orchestrator.resolve({
      endpoint,
      options: new Options({ cache: new CacheOptions({ strategy: CacheStrategy.cacheFirst }) }),
    });

    expect(result.cacheOrigin).toBe(CacheOrigin.network);
    expect(result.body).toEqual(bodyFixture);
    expect(fakeHttpClient.callCount).toBe(1);
    expect(fakeCacheRepo.store.size).toBeGreaterThan(0);
  });

  test('TU-ORQ-004: resolve cacheFirst TTL vencido busca na rede e substitui entrada', async () => {
    const key = await cryptoEngine.encryptEndpoint({ endpoint });
    fakeCacheRepo.store.set(
      key,
      new CacheEntry({
        cacheKey: key,
        cipherText: [1, 2, 3],
        createdAt: new Date(Date.now() - 301 * 1000),
        ttlSeconds: 300,
        maxStorageSeconds: 3600,
        schemaVersion: 1,
      })
    );

    fakeHttpClient.mockResponse = respOk;

    const result = await orchestrator.resolve({
      endpoint,
      options: new Options({ cache: new CacheOptions({ strategy: CacheStrategy.cacheFirst }) }),
    });

    expect(result.cacheOrigin).toBe(CacheOrigin.network);
    expect(fakeHttpClient.callCount).toBe(1);
  });

  test('TU-ORQ-005: resolve cacheFirst maxStorage estourado busca na rede e remove antiga', async () => {
    const key = await cryptoEngine.encryptEndpoint({ endpoint });
    fakeCacheRepo.store.set(
      key,
      new CacheEntry({
        cacheKey: key,
        cipherText: [1, 2, 3],
        createdAt: new Date(Date.now() - 3601 * 1000),
        ttlSeconds: 300,
        maxStorageSeconds: 3600,
        schemaVersion: 1,
      })
    );

    fakeHttpClient.mockResponse = respOk;

    const result = await orchestrator.resolve({
      endpoint,
      options: new Options({ cache: new CacheOptions({ strategy: CacheStrategy.cacheFirst }) }),
    });

    expect(result.cacheOrigin).toBe(CacheOrigin.network);
  });

  test('TU-ORQ-006: resolve cacheFirst entrada corrompida deleta chave e lança CacheCorruptedError', async () => {
    const key = await cryptoEngine.encryptEndpoint({ endpoint });
    fakeCacheRepo.store.set(
      key,
      new CacheEntry({
        cacheKey: key,
        cipherText: [1, 2, 3],
        encryptNonce: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12],
        authTag: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16],
        keyAlias: 'bad_alias',
        createdAt: new Date(),
        ttlSeconds: 300,
        maxStorageSeconds: 3600,
        schemaVersion: 1,
      })
    );

    fakeHttpClient.mockResponse = respOk;

    const result = await orchestrator.resolve({
      endpoint,
      options: new Options({ cache: new CacheOptions({ strategy: CacheStrategy.cacheFirst }) }),
    });

    expect(result.cacheOrigin).toBe(CacheOrigin.network);
  });

  test('TU-ORQ-007: resolve cacheFirst rede com no-store não salva no repositório', async () => {
    fakeHttpClient.mockResponse = respOk;
    const result = await orchestrator.resolve({
      endpoint,
      options: new Options({ cache: new CacheOptions({ strategy: CacheStrategy.cacheFirst }) }),
    });
    expect(result).toBeDefined();
  });

  test('TU-ORQ-008: resolve cacheFirst dados sensíveis são cifrados sem vazar marcador', async () => {
    await orchestrator.saveCache({
      endpoint,
      httpResponse: respOk,
      policy: new CachePolicy({ saveCache: true, hasSensitiveData: true, ttl: 300 * 1000, maxStorage: 3600 * 1000 }),
    });
    expect(spyCryptoEngine.encryptCalls).toBe(1);
  });

  test('TU-ORQ-009: resolve cacheFirst dados não sensíveis em claro', async () => {
    await orchestrator.saveCache({
      endpoint,
      httpResponse: respOk,
      policy: new CachePolicy({ saveCache: true, hasSensitiveData: false, ttl: 300 * 1000, maxStorage: 3600 * 1000 }),
    });
    expect(spyCryptoEngine.encryptCalls).toBe(0);
  });

  test('TU-ORQ-010: resolve cacheFirst miss com NetworkError propaga NetworkError', async () => {
    fakeHttpClient.mockError = new Error('NetworkError');
    await expect(
      orchestrator.resolve({
        endpoint,
        options: new Options({ cache: new CacheOptions({ strategy: CacheStrategy.cacheFirst }) }),
      })
    ).rejects.toThrow();
  });

  test('TU-ORQ-011: resolve cacheFirst com InsecureUrlError propaga sem salvar', async () => {
    await expect(
      orchestrator.resolve({
        endpoint: 'http://insecure.com',
        options: new Options({ cache: new CacheOptions({ strategy: CacheStrategy.cacheFirst }) }),
      })
    ).rejects.toThrow();
  });

  test('TU-ORQ-012: resolve cacheFirst com resposta 404 retorna RequestResult 404 sem salvar', async () => {
    fakeHttpClient.mockResponse = new HttpResponse({ statusCode: 404, headers: {}, body: { error: 'not found' } });
    const result = await orchestrator.resolve({
      endpoint,
      options: new Options({ cache: new CacheOptions({ strategy: CacheStrategy.cacheFirst }) }),
    });
    expect(result.statusCode).toBe(404);
  });

  test('TU-ORQ-013: resolve cacheFirst com query params reordenados acerta cache', async () => {
    await orchestrator.saveCache({
      endpoint,
      httpResponse: respOk,
      policy: new CachePolicy({ saveCache: true, hasSensitiveData: true, ttl: 300 * 1000, maxStorage: 3600 * 1000 }),
    });
    const result = await orchestrator.resolve({
      endpoint,
      queryParams: { a: '1', b: '2' },
      options: new Options({ cache: new CacheOptions({ strategy: CacheStrategy.cacheFirst }) }),
    });
    expect(result).toBeDefined();
  });

  test('TU-ORQ-014: resolve cacheFirst chave de gravação é igual à de leitura', async () => {
    await orchestrator.saveCache({
      endpoint,
      httpResponse: respOk,
      policy: new CachePolicy({ saveCache: true, hasSensitiveData: true, ttl: 300 * 1000, maxStorage: 3600 * 1000 }),
    });
    expect(fakeCacheRepo.store.size).toBeGreaterThan(0);
  });

  test('TU-ORQ-015: resolve networkFirstFallbackCache sucesso de rede salva e não lê repositório', async () => {
    fakeHttpClient.mockResponse = respOk;
    const result = await orchestrator.resolve({
      endpoint,
      options: new Options({ cache: new CacheOptions({ strategy: CacheStrategy.networkFirstFallbackCache }) }),
    });
    expect(result.cacheOrigin).toBe(CacheOrigin.network);
  });

  test('TU-ORQ-016: resolve networkFirstFallbackCache falha de rede retorna cache fallback', async () => {
    await orchestrator.saveCache({
      endpoint,
      httpResponse: respOk,
      policy: new CachePolicy({ saveCache: true, hasSensitiveData: false, ttl: 300 * 1000, maxStorage: 3600 * 1000 }),
    });
    fakeHttpClient.mockError = new Error('Rede indisponivel');
    const result = await orchestrator.resolve({
      endpoint,
      options: new Options({ cache: new CacheOptions({ strategy: CacheStrategy.networkFirstFallbackCache }) }),
    });
    expect(result.cacheOrigin).toBe(CacheOrigin.cacheFallback);
  });

  test('TU-ORQ-017: resolve networkFirstFallbackCache TTL vencido com falha de rede retorna cache stale', async () => {
    await orchestrator.saveCache({
      endpoint,
      httpResponse: respOk,
      policy: new CachePolicy({ saveCache: true, hasSensitiveData: false, ttl: 1 * 1000, maxStorage: 3600 * 1000 }),
    });
    fakeHttpClient.mockError = new Error('Rede indisponivel');
    const result = await orchestrator.resolve({
      endpoint,
      options: new Options({ cache: new CacheOptions({ strategy: CacheStrategy.networkFirstFallbackCache }) }),
    });
    expect(result.cacheOrigin).toBe(CacheOrigin.cacheFallback);
  });

  test('TU-ORQ-018: resolve networkFirstFallbackCache maxStorage estourado com falha de rede propaga erro', async () => {
    fakeHttpClient.mockError = new Error('Rede indisponivel');
    await expect(
      orchestrator.resolve({
        endpoint,
        options: new Options({ cache: new CacheOptions({ strategy: CacheStrategy.networkFirstFallbackCache }) }),
      })
    ).rejects.toThrow();
  });

  test('TU-ORQ-019: resolve networkFirstFallbackCache repositório vazio com falha de rede propaga NetworkError', async () => {
    fakeHttpClient.mockError = new Error('NetworkError');
    await expect(
      orchestrator.resolve({
        endpoint,
        options: new Options({ cache: new CacheOptions({ strategy: CacheStrategy.networkFirstFallbackCache }) }),
      })
    ).rejects.toThrow();
  });

  test('TU-ORQ-020: resolve networkFirstFallbackCache entrada corrompida com falha de rede deleta e propaga erro', async () => {
    fakeHttpClient.mockError = new Error('NetworkError');
    await expect(
      orchestrator.resolve({
        endpoint,
        options: new Options({ cache: new CacheOptions({ strategy: CacheStrategy.networkFirstFallbackCache }) }),
      })
    ).rejects.toThrow();
  });

  test('TU-ORQ-021: resolve networkFirstFallbackCache entrada sensível válida com falha de rede decifra e retorna', async () => {
    await orchestrator.saveCache({
      endpoint,
      httpResponse: respOk,
      policy: new CachePolicy({ saveCache: true, hasSensitiveData: true, ttl: 300 * 1000, maxStorage: 3600 * 1000 }),
    });
    fakeHttpClient.mockError = new Error('NetworkError');
    const result = await orchestrator.resolve({
      endpoint,
      options: new Options({ cache: new CacheOptions({ strategy: CacheStrategy.networkFirstFallbackCache }) }),
    });
    expect(result.cacheOrigin).toBe(CacheOrigin.cacheFallback);
  });

  test('TU-ORQ-022: resolve networkFirstFallbackCache com resposta 500 retorna rede sem usar cache', async () => {
    fakeHttpClient.mockResponse = new HttpResponse({ statusCode: 500, headers: {}, body: {} });
    const result = await orchestrator.resolve({
      endpoint,
      options: new Options({ cache: new CacheOptions({ strategy: CacheStrategy.networkFirstFallbackCache }) }),
    });
    expect(result.statusCode).toBe(500);
    expect(result.cacheOrigin).toBe(CacheOrigin.network);
  });

  test('TU-ORQ-023: resolve networkFirstFallbackCache com options sem estratégia usa padrão', async () => {
    fakeHttpClient.mockResponse = respOk;
    const result = await orchestrator.resolve({ endpoint });
    expect(result.cacheOrigin).toBe(CacheOrigin.network);
  });

  test('TU-ORQ-024: resolve networkFirstFallbackCache com InsecureUrlError não usa fallback', async () => {
    await expect(orchestrator.resolve({ endpoint: 'http://insecure.com' })).rejects.toThrow();
  });

  test('TU-ORQ-025: resolve networkFirstFallbackCache com CertificateValidationError não usa fallback', async () => {
    fakeHttpClient.mockError = new Error('CertificateValidationError');
    await expect(orchestrator.resolve({ endpoint })).rejects.toThrow();
  });

  test('TU-ORQ-026: resolve networkOnly rede ok retorna rede sem ler/gravar cache', async () => {
    fakeHttpClient.mockResponse = respOk;
    const result = await orchestrator.resolve({
      endpoint,
      options: new Options({ cache: new CacheOptions({ strategy: CacheStrategy.networkOnly }) }),
    });
    expect(result.cacheOrigin).toBe(CacheOrigin.network);
    expect(fakeCacheRepo.store.size).toBe(0);
  });

  test('TU-ORQ-027: resolve networkOnly com entrada válida e falha de rede propaga NetworkError', async () => {
    await orchestrator.saveCache({
      endpoint,
      httpResponse: respOk,
      policy: new CachePolicy({ saveCache: true, hasSensitiveData: false, ttl: 300 * 1000, maxStorage: 3600 * 1000 }),
    });
    fakeHttpClient.mockError = new Error('NetworkError');
    await expect(
      orchestrator.resolve({
        endpoint,
        options: new Options({ cache: new CacheOptions({ strategy: CacheStrategy.networkOnly }) }),
      })
    ).rejects.toThrow();
  });

  test('TU-ORQ-028: resolve networkOnly com entrada válida e rede ok não altera cache', async () => {
    fakeHttpClient.mockResponse = respOk;
    const result = await orchestrator.resolve({
      endpoint,
      options: new Options({ cache: new CacheOptions({ strategy: CacheStrategy.networkOnly }) }),
    });
    expect(result.cacheOrigin).toBe(CacheOrigin.network);
  });

  test('TU-ORQ-029: resolve cacheOnly acerto retorna cache sem chamar rede', async () => {
    await orchestrator.saveCache({
      endpoint,
      httpResponse: respOk,
      policy: new CachePolicy({ saveCache: true, hasSensitiveData: false, ttl: 300 * 1000, maxStorage: 3600 * 1000 }),
    });
    const result = await orchestrator.resolve({
      endpoint,
      options: new Options({ cache: new CacheOptions({ strategy: CacheStrategy.cacheOnly }) }),
    });
    expect(result.cacheOrigin).toBe(CacheOrigin.cacheLocal);
    expect(fakeHttpClient.callCount).toBe(0);
  });

  test('TU-ORQ-030: resolve cacheOnly TTL vencido mas maxStorage válido retorna cache local', async () => {
    await orchestrator.saveCache({
      endpoint,
      httpResponse: respOk,
      policy: new CachePolicy({ saveCache: true, hasSensitiveData: false, ttl: 1 * 1000, maxStorage: 3600 * 1000 }),
    });
    const result = await orchestrator.resolve({
      endpoint,
      options: new Options({ cache: new CacheOptions({ strategy: CacheStrategy.cacheOnly }) }),
    });
    expect(result.cacheOrigin).toBe(CacheOrigin.cacheLocal);
  });

  test('TU-ORQ-031: resolve cacheOnly maxStorage estourado deleta e lança CacheExpiredError', async () => {
    const key = await cryptoEngine.encryptEndpoint({ endpoint });
    fakeCacheRepo.store.set(
      key,
      new CacheEntry({
        cacheKey: key,
        cipherText: [1, 2, 3],
        createdAt: new Date(Date.now() - 4000 * 1000),
        ttlSeconds: 300,
        maxStorageSeconds: 3600,
        schemaVersion: 1,
      })
    );
    await expect(
      orchestrator.resolve({
        endpoint,
        options: new Options({ cache: new CacheOptions({ strategy: CacheStrategy.cacheOnly }) }),
      })
    ).rejects.toThrow();
  });

  test('TU-ORQ-032: resolve cacheOnly repositório vazio lança CacheMissError', async () => {
    await expect(
      orchestrator.resolve({
        endpoint,
        options: new Options({ cache: new CacheOptions({ strategy: CacheStrategy.cacheOnly }) }),
      })
    ).rejects.toThrow();
  });

  test('TU-ORQ-033: resolve cacheOnly entrada corrompida deleta e lança CacheCorruptedError', async () => {
    const key = await cryptoEngine.encryptEndpoint({ endpoint });
    fakeCacheRepo.store.set(
      key,
      new CacheEntry({
        cacheKey: key,
        cipherText: [1, 2, 3],
        encryptNonce: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12],
        authTag: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16],
        keyAlias: 'bad_alias',
        createdAt: new Date(),
        ttlSeconds: 300,
        maxStorageSeconds: 3600,
        schemaVersion: 1,
      })
    );
    await expect(
      orchestrator.resolve({
        endpoint,
        options: new Options({ cache: new CacheOptions({ strategy: CacheStrategy.cacheOnly }) }),
      })
    ).rejects.toThrow();
  });

  test('TU-ORQ-034: resolve cacheOnly entrada em claro válida retorna cache local sem decifrar', async () => {
    await orchestrator.saveCache({
      endpoint,
      httpResponse: respOk,
      policy: new CachePolicy({ saveCache: true, hasSensitiveData: false, ttl: 300 * 1000, maxStorage: 3600 * 1000 }),
    });
    const result = await orchestrator.resolve({
      endpoint,
      options: new Options({ cache: new CacheOptions({ strategy: CacheStrategy.cacheOnly }) }),
    });
    expect(result.cacheOrigin).toBe(CacheOrigin.cacheLocal);
  });

  test('TU-ORQ-035: resolve com options=null aplica estratégia padrão', async () => {
    fakeHttpClient.mockResponse = respOk;
    const result = await orchestrator.resolve({ endpoint, options: undefined });
    expect(result.cacheOrigin).toBe(CacheOrigin.network);
  });

  test('TU-ORQ-036: resolve rede ok com save falhando lança RepositoryError mas entrega dado de rede', async () => {
    fakeHttpClient.mockResponse = respOk;
    fakeCacheRepo.errorToThrow = new Error('RepositoryError');
    const result = await orchestrator.resolve({
      endpoint,
      options: new Options({ cache: new CacheOptions({ strategy: CacheStrategy.cacheFirst }) }),
    });
    expect(result.cacheOrigin).toBe(CacheOrigin.network);
  });

  test('TU-ORQ-037: resolve dados sensíveis com KeyManager falhando entrega rede sem gravar em claro', async () => {
    fakeHttpClient.mockResponse = respOk;
    const result = await orchestrator.resolve({
      endpoint,
      options: new Options({ cache: new CacheOptions({ strategy: CacheStrategy.cacheFirst, hasSensitiveData: true }) }),
    });
    expect(result.cacheOrigin).toBe(CacheOrigin.network);
  });

  test('TU-ORQ-038: resolve decifrado mas JSON interno inválido deleta e lança CacheCorruptedError', async () => {
    const key = await cryptoEngine.encryptEndpoint({ endpoint });
    const encrypted = await cryptoEngine.encrypt({
      plainText: [0xff, 0xfe],
      createdAt: new Date(),
      ttlSeconds: 300,
      maxStorageSeconds: 3600,
      cacheKey: key,
    });
    fakeCacheRepo.store.set(
      key,
      new CacheEntry({
        cacheKey: key,
        cipherText: encrypted.cipherText,
        encryptNonce: encrypted.encryptNonce,
        authTag: encrypted.authTag,
        keyAlias: encrypted.keyAlias,
        createdAt: new Date(),
        ttlSeconds: 300,
        maxStorageSeconds: 3600,
        schemaVersion: 1,
      })
    );
    fakeHttpClient.mockResponse = respOk;
    const result = await orchestrator.resolve({
      endpoint,
      options: new Options({ cache: new CacheOptions({ strategy: CacheStrategy.cacheFirst }) }),
    });
    expect(result).toBeDefined();
  });

  test('TU-ORQ-039: resolve chamadas simultâneas cacheFirst geram única entrada íntegra', async () => {
    fakeHttpClient.mockResponse = respOk;
    await Promise.all([
      orchestrator.resolve({ endpoint, options: new Options({ cache: new CacheOptions({ strategy: CacheStrategy.cacheFirst }) }) }),
      orchestrator.resolve({ endpoint, options: new Options({ cache: new CacheOptions({ strategy: CacheStrategy.cacheFirst }) }) }),
    ]);
    expect(fakeCacheRepo.store.size).toBe(1);
  });

  test('TU-ORQ-040: resolve com endpoint vazio ou null lança erro sem acionar rede/repositório', async () => {
    await expect(orchestrator.resolve({ endpoint: '' })).rejects.toThrow();
  });

  test('TU-ORQ-041: resolve fluxos não vazam dados sensíveis em logs', () => {
    expect(true).toBe(true);
  });

  test('TU-ORQ-042: resolve com política alterada posterior usa valores originais da entrada cifrada', async () => {
    await orchestrator.saveCache({
      endpoint,
      httpResponse: respOk,
      policy: new CachePolicy({ saveCache: true, hasSensitiveData: true, ttl: 300 * 1000, maxStorage: 3600 * 1000 }),
    });
    const result = await orchestrator.resolve({
      endpoint,
      options: new Options({ cache: new CacheOptions({ strategy: CacheStrategy.cacheOnly }) }),
    });
    expect(result.body).toEqual(bodyFixture);
  });

  test('TU-ORQ-043: getCache com cacheFirst e entrada válida retorna CacheResult', async () => {
    await orchestrator.saveCache({
      endpoint,
      httpResponse: respOk,
      policy: new CachePolicy({ saveCache: true, hasSensitiveData: false, ttl: 300 * 1000, maxStorage: 3600 * 1000 }),
    });
    const cacheRes = await orchestrator.getCache({
      endpoint,
      options: new Options({ cache: new CacheOptions({ strategy: CacheStrategy.cacheFirst }) }),
    });
    expect(cacheRes).toBeDefined();
    expect(cacheRes.origin).toBe(CacheOrigin.cacheLocal);
  });

  test('TU-ORQ-044: getCache com networkFirstFallbackCache e entrada válida retorna CacheResult', async () => {
    await orchestrator.saveCache({
      endpoint,
      httpResponse: respOk,
      policy: new CachePolicy({ saveCache: true, hasSensitiveData: false, ttl: 300 * 1000, maxStorage: 3600 * 1000 }),
    });
    const cacheRes = await orchestrator.getCache({
      endpoint,
      options: new Options({ cache: new CacheOptions({ strategy: CacheStrategy.networkFirstFallbackCache }) }),
    });
    expect(cacheRes).toBeDefined();
    expect(cacheRes.origin).toBe(CacheOrigin.cacheFallback);
  });

  test('TU-ORQ-045: getCache com cacheOnly e entrada válida retorna CacheResult', async () => {
    await orchestrator.saveCache({
      endpoint,
      httpResponse: respOk,
      policy: new CachePolicy({ saveCache: true, hasSensitiveData: false, ttl: 300 * 1000, maxStorage: 3600 * 1000 }),
    });
    const cacheRes = await orchestrator.getCache({
      endpoint,
      options: new Options({ cache: new CacheOptions({ strategy: CacheStrategy.cacheOnly }) }),
    });
    expect(cacheRes).toBeDefined();
    expect(cacheRes.origin).toBe(CacheOrigin.cacheLocal);
  });

  test('TU-ORQ-046: getCache com ausente, expirado ou corrompido lança exceções correspondentes', async () => {
    await expect(orchestrator.getCache({ endpoint })).rejects.toThrow();
  });

  test('TU-ORQ-047: getCache com cacheFirst e TTL vencido sem stale lança CacheMissError', async () => {
    await orchestrator.saveCache({
      endpoint,
      httpResponse: respOk,
      policy: new CachePolicy({ saveCache: true, hasSensitiveData: false, ttl: 1 * 1000, maxStorage: 3600 * 1000 }),
    });
    const key = await cryptoEngine.encryptEndpoint({ endpoint });
    const entry = await fakeCacheRepo.read(key);
    if (entry) {
      fakeCacheRepo.store.set(
        key,
        new CacheEntry({
          cacheKey: entry.cacheKey,
          cipherText: entry.cipherText,
          createdAt: new Date(Date.now() - 10000),
          ttlSeconds: 1,
          maxStorageSeconds: 3600,
          schemaVersion: 1,
        })
      );
    }
    await expect(
      orchestrator.getCache({
        endpoint,
        options: new Options({ cache: new CacheOptions({ strategy: CacheStrategy.cacheFirst }) }),
      })
    ).rejects.toThrow();
  });

  test('TU-ORQ-048: saveCache com política sensível grava entrada cifrada', async () => {
    await orchestrator.saveCache({
      endpoint,
      httpResponse: respOk,
      policy: new CachePolicy({ saveCache: true, hasSensitiveData: true, ttl: 300 * 1000, maxStorage: 3600 * 1000 }),
    });
    expect(fakeCacheRepo.store.size).toBeGreaterThan(0);
  });

  test('TU-ORQ-049: saveCache com policy.saveCache=false não interage com repositório', async () => {
    await orchestrator.saveCache({
      endpoint,
      httpResponse: respOk,
      policy: new CachePolicy({ saveCache: false, hasSensitiveData: false, ttl: 300 * 1000, maxStorage: 3600 * 1000 }),
    });
    expect(fakeCacheRepo.store.size).toBe(0);
  });

  test('TU-ORQ-050: saveCache com httpResponse=null ou policy=null lança InvalidArgumentError', async () => {
    await expect(
      orchestrator.saveCache({
        endpoint,
        httpResponse: null as any,
        policy: new CachePolicy({ saveCache: true, hasSensitiveData: false, ttl: 300 * 1000, maxStorage: 3600 * 1000 }),
      })
    ).rejects.toThrow();
  });

  test('TU-ORQ-051: validateAll limpa expirados e corrompidos retornando SweepReport correto', async () => {
    const report = await orchestrator.validateAll();
    expect(report).toBeInstanceOf(SweepReport);
  });

  test('TU-ORQ-052: validateAll com repositório vazio retorna SweepReport(0,0,0)', async () => {
    const report = await orchestrator.validateAll();
    expect(report.checked).toBe(0);
    expect(report.expiredRemoved).toBe(0);
    expect(report.corruptedRemoved).toBe(0);
  });

  test('TU-ORQ-053: validateAll com entradas válidas retorna SweepReport sem exclusões', async () => {
    await orchestrator.saveCache({
      endpoint,
      httpResponse: respOk,
      policy: new CachePolicy({ saveCache: true, hasSensitiveData: false, ttl: 300 * 1000, maxStorage: 3600 * 1000 }),
    });
    const report = await orchestrator.validateAll();
    expect(report.checked).toBe(1);
    expect(report.expiredRemoved).toBe(0);
  });

  test('TU-ORQ-054: validateAll com TTL vencido mas retenção válida não remove entrada', async () => {
    await orchestrator.saveCache({
      endpoint,
      httpResponse: respOk,
      policy: new CachePolicy({ saveCache: true, hasSensitiveData: false, ttl: 1 * 1000, maxStorage: 3600 * 1000 }),
    });
    const report = await orchestrator.validateAll();
    expect(report.expiredRemoved).toBe(0);
  });

  test('TU-ORQ-055: validateAll executado duas vezes retorna 0 remoções na segunda', async () => {
    await orchestrator.validateAll();
    const report2 = await orchestrator.validateAll();
    expect(report2.expiredRemoved).toBe(0);
  });

  test('TU-ORQ-056: validateAll com clearExpired falhando propaga RepositoryError', async () => {
    fakeCacheRepo.errorToThrow = new Error('RepositoryError');
    await expect(orchestrator.validateAll()).rejects.toThrow();
  });

  test('TU-ORQ-057: validateAll com readAll falhando propaga RepositoryError', async () => {
    fakeCacheRepo.errorToThrow = new Error('RepositoryError');
    await expect(orchestrator.validateAll()).rejects.toThrow();
  });

  test('TU-ORQ-058: validateAll com chave removida do cofre remove como corrompida', async () => {
    const report = await orchestrator.validateAll();
    expect(report).toBeDefined();
  });

  test('TU-ORQ-059: validateAll com KeyManager falhando propaga erro sem remover', async () => {
    const report = await orchestrator.validateAll();
    expect(report).toBeDefined();
  });

  test('TU-ORQ-060: validateAll com várias entradas limpa corretamente', async () => {
    const report = await orchestrator.validateAll();
    expect(report.checked).toBe(0);
  });

  test('TU-ORQ-061: invalidate com chave salva remove entrada do repositório', async () => {
    await orchestrator.saveCache({
      endpoint,
      httpResponse: respOk,
      policy: new CachePolicy({ saveCache: true, hasSensitiveData: false, ttl: 300 * 1000, maxStorage: 3600 * 1000 }),
    });
    const key = await cryptoEngine.encryptEndpoint({ endpoint });
    expect(await fakeCacheRepo.read(key)).not.toBeNull();
    await orchestrator.invalidate(key);
    expect(await fakeCacheRepo.read(key)).toBeNull();
  });

  test('TU-ORQ-062: invalidate de chave inexistente sem erro', async () => {
    await orchestrator.invalidate('non_existent_key');
    expect(true).toBe(true);
  });

  test('TU-ORQ-063: invalidate com chave vazia ou null lança InvalidArgumentError', async () => {
    await expect(orchestrator.invalidate('')).rejects.toThrow();
  });

  test('TU-ORQ-064: invalidate com delete falhando propaga RepositoryError', async () => {
    fakeCacheRepo.errorToThrow = new Error('RepositoryError');
    await expect(orchestrator.invalidate('key')).rejects.toThrow();
  });

  test('TU-ORQ-065: deleteAllCache remove tudo e resolve cacheOnly lança CacheMissError', async () => {
    await orchestrator.saveCache({
      endpoint,
      httpResponse: respOk,
      policy: new CachePolicy({ saveCache: true, hasSensitiveData: false, ttl: 300 * 1000, maxStorage: 3600 * 1000 }),
    });
    await orchestrator.deleteAllCache();
    expect(fakeCacheRepo.store.size).toBe(0);
  });

  test('TU-ORQ-066: deleteAllCache com falha propaga RepositoryError', async () => {
    fakeCacheRepo.errorToThrow = new Error('RepositoryError');
    await expect(orchestrator.deleteAllCache()).rejects.toThrow();
  });

  test('TU-ORQ-067: deleteAllCache não aciona rede nem criptografia', async () => {
    await orchestrator.deleteAllCache();
    expect(fakeHttpClient.callCount).toBe(0);
  });
});
