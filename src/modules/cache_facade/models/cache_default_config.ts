import { CacheStrategy } from './cache_strategy';
import { CachePolicyStrategy } from './cache_policy_strategy';

export interface CacheDefaultConfigParams {
  ttlDuration?: number;
  maxStorageDuration?: number;
  cacheStrategy?: CacheStrategy;
  policyStrategy?: CachePolicyStrategy;
}

export class CacheDefaultConfig {
  readonly ttlDuration: number;
  readonly maxStorageDuration: number;
  readonly cacheStrategy: CacheStrategy;
  readonly policyStrategy: CachePolicyStrategy;

  constructor(params: CacheDefaultConfigParams = {}) {
    this.ttlDuration = params.ttlDuration ?? 0;
    this.maxStorageDuration = params.maxStorageDuration ?? 0;
    this.cacheStrategy = params.cacheStrategy ?? CacheStrategy.networkFirstFallbackCache;
    this.policyStrategy = params.policyStrategy ?? CachePolicyStrategy.httpHeadersFirst;
  }
}
