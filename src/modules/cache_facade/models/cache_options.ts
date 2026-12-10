import { CacheStrategy } from './cache_strategy';
import { CachePolicyStrategy } from './cache_policy_strategy';

export interface CacheOptionsParams {
  strategy?: CacheStrategy;
  ttlOverride?: number;
  maxStorageOverride?: number;
  hasSensitiveData?: boolean;
  policyStrategy?: CachePolicyStrategy;
}

export class CacheOptions {
  readonly strategy?: CacheStrategy;
  readonly policyStrategy?: CachePolicyStrategy;
  readonly ttlOverride?: number;
  readonly maxStorageOverride?: number;
  readonly hasSensitiveData: boolean;

  constructor(params: CacheOptionsParams = {}) {
    this.strategy = params.strategy;
    this.ttlOverride = params.ttlOverride;
    this.maxStorageOverride = params.maxStorageOverride;
    this.hasSensitiveData = params.hasSensitiveData ?? true;
    this.policyStrategy = params.policyStrategy;
  }
}
