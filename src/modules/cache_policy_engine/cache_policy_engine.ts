import type { CacheOptions } from '../cache_facade/models/cache_options';
import type { CacheStrategy } from '../cache_facade/models/cache_strategy';
import { CacheDefaultConfig } from '../cache_facade/models/cache_default_config';
import { CachePolicy } from './models/cache_policy';

export interface CachePolicyEngine {
  resolvePolicy(params: {
    cacheOptions?: CacheOptions;
    responseHeaders?: Record<string, string>;
  }): CachePolicy;

  allowStaleCache(strategy?: CacheStrategy): boolean;
}

export class CachePolicyEngineImpl implements CachePolicyEngine {
  private readonly defaultConfig: CacheDefaultConfig;

  constructor(defaultConfig: CacheDefaultConfig = new CacheDefaultConfig()) {
    this.defaultConfig = defaultConfig;
  }

  resolvePolicy(_params: {
    cacheOptions?: CacheOptions;
    responseHeaders?: Record<string, string>;
  }): CachePolicy {
    throw new Error('Not implemented');
  }

  allowStaleCache(_strategy?: CacheStrategy): boolean {
    throw new Error('Not implemented');
  }
}
