import type { CacheOptions } from '../cache_facade/models/cache_options';
import { CacheStrategy } from '../cache_facade/models/cache_strategy';
import { CachePolicyStrategy } from '../cache_facade/models/cache_policy_strategy';
import { CacheDefaultConfig } from '../cache_facade/models/cache_default_config';
import { CachePolicy } from './models/cache_policy';

export interface CachePolicyEngine {
  resolvePolicy(params: {
    cacheOptions?: CacheOptions;
    responseHeaders?: Record<string, string>;
  }): CachePolicy;

  allowStaleCache(strategy?: CacheStrategy | null): boolean;
}

export class CachePolicyEngineImpl implements CachePolicyEngine {
  private readonly defaultConfig: CacheDefaultConfig;

  constructor(defaultConfig: CacheDefaultConfig = new CacheDefaultConfig()) {
    this.defaultConfig = defaultConfig;
  }

  resolvePolicy(params: {
    cacheOptions?: CacheOptions | null;
    responseHeaders?: Record<string, string> | null;
  }): CachePolicy {
    const cacheOptions = params.cacheOptions ?? undefined;
    const responseHeaders = params.responseHeaders ?? undefined;

    const strategy = cacheOptions?.strategy ?? this.defaultConfig.cacheStrategy;
    const policyStrategy = cacheOptions?.policyStrategy ?? this.defaultConfig.policyStrategy;

    let ttl = cacheOptions?.ttlOverride ?? this.defaultConfig.ttlDuration;
    const maxStorage = cacheOptions?.maxStorageOverride ?? this.defaultConfig.maxStorageDuration;
    const hasSensitiveData = cacheOptions?.hasSensitiveData ?? true;
    let saveCache = true;

    if (strategy === CacheStrategy.networkOnly || strategy === CacheStrategy.cacheOnly) {
      saveCache = false;
    }

    if (
      policyStrategy === CachePolicyStrategy.httpHeadersFirst ||
      policyStrategy === CachePolicyStrategy.httpHeadersOnly
    ) {
      let cacheControl: string | undefined;
      if (responseHeaders) {
        for (const [key, val] of Object.entries(responseHeaders)) {
          if (key.toLowerCase() === 'cache-control') {
            cacheControl = val;
            break;
          }
        }
      }

      if (policyStrategy === CachePolicyStrategy.httpHeadersOnly && !cacheControl) {
        saveCache = false;
      }

      if (cacheControl) {
        const directives = cacheControl
          .toLowerCase()
          .split(',')
          .map((s) => s.trim());

        if (
          (directives.includes('no-store') || directives.includes('no-cache')) &&
          policyStrategy === CachePolicyStrategy.httpHeadersOnly
        ) {
          saveCache = false;
        }

        for (const directive of directives) {
          if (directive.startsWith('max-age=')) {
            const secondsStr = directive.substring('max-age='.length);
            const seconds = Number(secondsStr);
            if (!isNaN(seconds) && seconds >= 0) {
              ttl = seconds * 1000;
            }
          }
        }
      }
    }

    const effectiveSaveCache = maxStorage > 0 || ttl > 0 ? saveCache : false;

    return new CachePolicy({
      saveCache: effectiveSaveCache,
      hasSensitiveData,
      ttl,
      maxStorage: maxStorage > 0 ? maxStorage : ttl,
    });
  }

  allowStaleCache(strategy?: CacheStrategy | null): boolean {
    const effectiveStrategy = strategy ?? this.defaultConfig.cacheStrategy;

    return (
      effectiveStrategy === CacheStrategy.cacheOnly ||
      effectiveStrategy === CacheStrategy.networkFirstFallbackCache
    );
  }
}
