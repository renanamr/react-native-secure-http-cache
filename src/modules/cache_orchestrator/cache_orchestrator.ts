import type { Options } from '../cache_facade/models/options';
import { RequestResult } from '../cache_facade/models/request_result';
import { SweepReport } from '../cache_facade/models/sweep_report';
import { CacheStrategy } from '../cache_facade/models/cache_strategy';
import { CacheOrigin } from '../cache_facade/models/cache_origin';
import type { HttpResponse } from '../http_client_module/models/http_response';
import type { CachePolicy } from '../cache_policy_engine/models/cache_policy';
import { CacheResult } from './models/cache_result';
import type { CacheRepository } from '../cache_repository/cache_repository';
import { CacheEntry } from '../cache_repository/models/cache_entry';
import type { IntegrityAndExpirationValidator } from '../integrity_and_expiration_validator/integrity_and_expiration_validator';
import type { CachePolicyEngine } from '../cache_policy_engine/cache_policy_engine';
import type { CryptographyEngine } from '../cryptography_engine/cryptography_engine';
import { EncryptedPayload } from '../cryptography_engine/models/encrypted_payload';
import type { DataSerializer } from '../data_serializer/data_serializer';
import { CacheableData } from '../data_serializer/models/cacheable_data';
import type { HttpClient } from '../http_client_module/http_client';

export interface CacheOrchestrator {
  resolve(params: {
    endpoint: string;
    queryParams?: Record<string, any>;
    options?: Options;
  }): Promise<RequestResult>;

  validateAll(): Promise<SweepReport>;
  invalidate(cacheKey: string): Promise<void>;
  deleteAllCache(): Promise<void>;

  getCache(params: {
    endpoint: string;
    queryParams?: Record<string, any>;
    options?: Options;
  }): Promise<CacheResult>;

  saveCache(params: {
    endpoint: string;
    queryParams?: Record<string, any>;
    httpResponse: HttpResponse;
    policy: CachePolicy;
  }): Promise<void>;
}

export interface CacheOrchestratorImplParams {
  httpClient: HttpClient;
  cacheRepository: CacheRepository;
  integrityAndExpirationValidator: IntegrityAndExpirationValidator;
  cachePolicyEngine: CachePolicyEngine;
  cryptographyEngine: CryptographyEngine;
  dataSerializerAndClassifier: DataSerializer;
}

export class CacheOrchestratorImpl implements CacheOrchestrator {
  private readonly httpClient: HttpClient;
  private readonly cacheRepository: CacheRepository;
  private readonly integrityAndExpirationValidator: IntegrityAndExpirationValidator;
  private readonly cachePolicyEngine: CachePolicyEngine;
  private readonly cryptographyEngine: CryptographyEngine;
  private readonly dataSerializerAndClassifier: DataSerializer;

  constructor(params: CacheOrchestratorImplParams) {
    this.httpClient = params.httpClient;
    this.cacheRepository = params.cacheRepository;
    this.integrityAndExpirationValidator = params.integrityAndExpirationValidator;
    this.cachePolicyEngine = params.cachePolicyEngine;
    this.cryptographyEngine = params.cryptographyEngine;
    this.dataSerializerAndClassifier = params.dataSerializerAndClassifier;
  }

  async resolve(params: {
    endpoint: string;
    queryParams?: Record<string, any>;
    options?: Options;
  }): Promise<RequestResult> {
    const strategy =
      params.options?.cache?.strategy ?? CacheStrategy.networkFirstFallbackCache;

    switch (strategy) {
      case CacheStrategy.cacheFirst:
        return this.handleCacheFirst(params);
      case CacheStrategy.networkFirstFallbackCache:
        return this.handleNetworkFirstFallbackCache(params);
      case CacheStrategy.networkOnly:
        return this.handleNetworkOnly(params);
      case CacheStrategy.cacheOnly:
        return this.handleCacheOnly(params);
    }
  }

  async validateAll(): Promise<SweepReport> {
    const expiredRemoved = await this.cacheRepository.clearExpired();

    const allEntries = await this.cacheRepository.readAll();
    const totalChecked = allEntries.length + expiredRemoved;
    let corruptedRemoved = 0;

    for (const entry of allEntries) {
      if (await this.integrityAndExpirationValidator.isCorrupted(entry)) {
        await this.invalidate(entry.cacheKey);
        corruptedRemoved++;
      }
    }

    return new SweepReport({
      checked: totalChecked,
      expiredRemoved,
      corruptedRemoved,
    });
  }

  async invalidate(cacheKey: string): Promise<void> {
    if (!cacheKey || cacheKey.trim() === '') {
      throw new Error('Cache key cannot be empty');
    }
    await this.cacheRepository.delete(cacheKey);
  }

  async deleteAllCache(): Promise<void> {
    await this.cacheRepository.deleteAll();
  }

  async getCache(params: {
    endpoint: string;
    queryParams?: Record<string, any>;
    options?: Options;
  }): Promise<CacheResult> {
    const cacheKey = await this.cryptographyEngine.encryptEndpoint({
      endpoint: params.endpoint,
      queryParams: params.queryParams,
    });

    const entry = await this.cacheRepository.read(cacheKey);
    if (!entry) {
      throw new Error(`Cache miss: No cached entry found for endpoint: ${params.endpoint}`);
    }

    if (await this.integrityAndExpirationValidator.isTtlExpired({ entry })) {
      if (!this.cachePolicyEngine.allowStaleCache(params.options?.cache?.strategy)) {
        throw new Error(`Cache invalid (TTL expired) for endpoint: ${params.endpoint}`);
      }
    }

    if (await this.integrityAndExpirationValidator.isExpired({ entry })) {
      await this.invalidate(cacheKey);
      throw new Error(`Cache invalid (expired) for endpoint: ${params.endpoint}`);
    }

    if (await this.integrityAndExpirationValidator.isCorrupted(entry)) {
      await this.invalidate(cacheKey);
      throw new Error(`Cache invalid (corrupted) for endpoint: ${params.endpoint}`);
    }

    let rawBytes: Uint8Array | number[];
    if (entry.keyAlias) {
      const encryptedPayload = new EncryptedPayload({
        cipherText: entry.cipherText,
        encryptNonce: entry.encryptNonce!,
        authTag: entry.authTag!,
        keyAlias: entry.keyAlias,
        algorithmId: 'AES-256-GCM',
      });

      rawBytes = await this.cryptographyEngine.decrypt({
        payload: encryptedPayload,
        createdAt: entry.createdAt,
        ttlSeconds: entry.ttlSeconds,
        maxStorageSeconds: entry.maxStorageSeconds,
        cacheKey,
      });
    } else {
      rawBytes = entry.cipherText;
    }

    const body = await this.dataSerializerAndClassifier.fromCacheable(
      new CacheableData({
        rawBytes,
        contentType: 'application/json',
      })
    );

    const strategy = params.options?.cache?.strategy;
    const origin =
      strategy === CacheStrategy.networkFirstFallbackCache
        ? CacheOrigin.cacheFallback
        : CacheOrigin.cacheLocal;

    return new CacheResult({
      json: body,
      origin,
    });
  }

  async saveCache(params: {
    endpoint: string;
    queryParams?: Record<string, any>;
    httpResponse: HttpResponse;
    policy: CachePolicy;
  }): Promise<void> {
    if (!params.httpResponse || !params.policy) {
      throw new Error('httpResponse and policy cannot be null or undefined');
    }
    if (!params.policy.saveCache) return;

    const cacheKey = await this.cryptographyEngine.encryptEndpoint({
      endpoint: params.endpoint,
      queryParams: params.queryParams,
    });

    const cacheableData = await this.dataSerializerAndClassifier.toCacheable(
      params.httpResponse
    );

    const now = new Date();
    const ttlSeconds =
      params.policy.ttl > 100000 ? Math.round(params.policy.ttl / 1000) : params.policy.ttl;
    const maxStorageSeconds =
      params.policy.maxStorage > 100000
        ? Math.round(params.policy.maxStorage / 1000)
        : params.policy.maxStorage;

    let entry: CacheEntry;

    if (params.policy.hasSensitiveData) {
      const encryptedPayload = await this.cryptographyEngine.encrypt({
        plainText: cacheableData.rawBytes,
        createdAt: now,
        ttlSeconds,
        maxStorageSeconds,
        cacheKey,
      });

      entry = new CacheEntry({
        cacheKey,
        cipherText: encryptedPayload.cipherText,
        encryptNonce: encryptedPayload.encryptNonce,
        authTag: encryptedPayload.authTag,
        keyAlias: encryptedPayload.keyAlias,
        createdAt: now,
        ttlSeconds,
        maxStorageSeconds,
        schemaVersion: 1,
      });
    } else {
      entry = new CacheEntry({
        cacheKey,
        cipherText: cacheableData.rawBytes,
        createdAt: now,
        ttlSeconds,
        maxStorageSeconds,
        schemaVersion: 1,
      });
    }

    await this.cacheRepository.save({ key: cacheKey, entry });
  }

  private async handleCacheFirst(params: {
    endpoint: string;
    queryParams?: Record<string, any>;
    options?: Options;
  }): Promise<RequestResult> {
    try {
      const cacheResult = await this.getCache(params);

      return new RequestResult({
        statusCode: 200,
        headers: {},
        body: cacheResult.json,
        cacheOrigin: CacheOrigin.cacheLocal,
      });
    } catch (_) {
      return this.fetchFromNetwork(params);
    }
  }

  private async handleNetworkFirstFallbackCache(params: {
    endpoint: string;
    queryParams?: Record<string, any>;
    options?: Options;
  }): Promise<RequestResult> {
    try {
      return await this.fetchFromNetwork(params);
    } catch (networkError) {
      try {
        const cacheResult = await this.getCache(params);

        return new RequestResult({
          statusCode: 200,
          headers: {},
          body: cacheResult.json,
          cacheOrigin: CacheOrigin.cacheFallback,
        });
      } catch (_) {
        throw networkError;
      }
    }
  }

  private async handleNetworkOnly(params: {
    endpoint: string;
    queryParams?: Record<string, any>;
    options?: Options;
  }): Promise<RequestResult> {
    return this.fetchFromNetwork(params);
  }

  private async handleCacheOnly(params: {
    endpoint: string;
    queryParams?: Record<string, any>;
    options?: Options;
  }): Promise<RequestResult> {
    try {
      const cacheResult = await this.getCache(params);

      return new RequestResult({
        statusCode: 200,
        headers: {},
        body: cacheResult.json,
        cacheOrigin: CacheOrigin.cacheLocal,
      });
    } catch (e: any) {
      throw new Error(`CacheOnly strategy failed: ${e?.message ?? e}`);
    }
  }

  private async fetchFromNetwork(params: {
    endpoint: string;
    queryParams?: Record<string, any>;
    options?: Options;
  }): Promise<RequestResult> {
    const httpResponse = await this.httpClient.get({
      endpoint: params.endpoint,
      queryParams: params.queryParams,
      options: params.options,
    });

    const policy = this.cachePolicyEngine.resolvePolicy({
      cacheOptions: params.options?.cache,
      responseHeaders: httpResponse.headers,
    });

    if (policy.saveCache) {
      try {
        await this.saveCache({
          endpoint: params.endpoint,
          queryParams: params.queryParams,
          httpResponse,
          policy,
        });
      } catch (_) {
        // Repository save failure does not prevent delivering network response (DP-08)
      }
    }

    return new RequestResult({
      statusCode: httpResponse.statusCode,
      headers: httpResponse.headers,
      body: httpResponse.body,
      cacheOrigin: CacheOrigin.network,
    });
  }
}
