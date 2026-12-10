import type { CacheFacade } from './modules/cache_facade/cache_facade';
import { CacheDefaultConfig } from './modules/cache_facade/models/cache_default_config';
import type { Options } from './modules/cache_facade/models/options';
import type { RequestResult } from './modules/cache_facade/models/request_result';
import type { SweepReport } from './modules/cache_facade/models/sweep_report';
import type { SecureCacheDependencies } from './modules/cache_facade/secure_cache_dependencies';
import type { CacheOrchestrator } from './modules/cache_orchestrator/cache_orchestrator';
import type { HttpClient } from './modules/http_client_module/http_client';
import type { KeyManager } from './modules/key_management_module/key_manager';
import type { RootIntegrityValidator } from './modules/root_integrity_validator/root_integrity_validator';

export interface ReactSecureHttpCacheOptions {
  defaultConfig?: CacheDefaultConfig;
  dependencies?: SecureCacheDependencies;
}

export class ReactSecureHttpCache implements CacheFacade {
  private readonly _cacheOrchestrator: CacheOrchestrator;
  private readonly _httpClient: HttpClient;
  private readonly _keyManager: KeyManager;
  private readonly _rootIntegrityValidator: RootIntegrityValidator;

  readonly defaultConfig: CacheDefaultConfig;

  constructor(options: ReactSecureHttpCacheOptions = {}) {
    this.defaultConfig = options.defaultConfig ?? new CacheDefaultConfig();
    if (options.dependencies) {
      this._cacheOrchestrator = options.dependencies.cacheOrchestrator;
      this._httpClient = options.dependencies.httpClient;
      this._keyManager = options.dependencies.keyManager;
      this._rootIntegrityValidator = options.dependencies.rootIntegrityValidator;
    } else {
      throw new Error('Not implemented');
    }
  }

  static testing(_params: { dependencies: SecureCacheDependencies }): ReactSecureHttpCache {
    throw new Error('Not implemented');
  }

  get(_params: {
    endpoint: string;
    queryParams?: Record<string, any>;
    options?: Options;
  }): Promise<RequestResult> {
    throw new Error('Not implemented');
  }

  post(_params: {
    endpoint: string;
    body: any;
    options?: Options;
  }): Promise<RequestResult> {
    throw new Error('Not implemented');
  }

  put(_params: {
    endpoint: string;
    body: any;
    options?: Options;
  }): Promise<RequestResult> {
    throw new Error('Not implemented');
  }

  delete(_params: {
    endpoint: string;
    options?: Options;
  }): Promise<RequestResult> {
    throw new Error('Not implemented');
  }

  patch(_params: {
    endpoint: string;
    body: any;
    options?: Options;
  }): Promise<RequestResult> {
    throw new Error('Not implemented');
  }

  configurePinning(_pins: any[]): Promise<void> {
    throw new Error('Not implemented');
  }

  saveCredential(_params: { alias: string; value: string }): Promise<void> {
    throw new Error('Not implemented');
  }

  getCredential(_alias: string): Promise<string | null> {
    throw new Error('Not implemented');
  }

  deleteAllCache(): Promise<void> {
    throw new Error('Not implemented');
  }

  validateAllEntries(): Promise<SweepReport> {
    throw new Error('Not implemented');
  }

  isDeviceCompromised(): Promise<boolean> {
    throw new Error('Not implemented');
  }
}
