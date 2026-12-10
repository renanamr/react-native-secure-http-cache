import type { Options } from '../cache_facade/models/options';
import type { RequestResult } from '../cache_facade/models/request_result';
import type { SweepReport } from '../cache_facade/models/sweep_report';
import type { HttpResponse } from '../http_client_module/models/http_response';
import type { CachePolicy } from '../cache_policy_engine/models/cache_policy';
import { CacheResult } from './models/cache_result';
import type { CacheRepository } from '../cache_repository/cache_repository';
import type { IntegrityAndExpirationValidator } from '../integrity_and_expiration_validator/integrity_and_expiration_validator';
import type { CachePolicyEngine } from '../cache_policy_engine/cache_policy_engine';
import type { CryptographyEngine } from '../cryptography_engine/cryptography_engine';
import type { DataSerializer } from '../data_serializer/data_serializer';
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

  resolve(_params: {
    endpoint: string;
    queryParams?: Record<string, any>;
    options?: Options;
  }): Promise<RequestResult> {
    throw new Error('Not implemented');
  }

  validateAll(): Promise<SweepReport> {
    throw new Error('Not implemented');
  }

  invalidate(_cacheKey: string): Promise<void> {
    throw new Error('Not implemented');
  }

  deleteAllCache(): Promise<void> {
    throw new Error('Not implemented');
  }

  getCache(_params: {
    endpoint: string;
    queryParams?: Record<string, any>;
    options?: Options;
  }): Promise<CacheResult> {
    throw new Error('Not implemented');
  }

  saveCache(_params: {
    endpoint: string;
    queryParams?: Record<string, any>;
    httpResponse: HttpResponse;
    policy: CachePolicy;
  }): Promise<void> {
    throw new Error('Not implemented');
  }
}
