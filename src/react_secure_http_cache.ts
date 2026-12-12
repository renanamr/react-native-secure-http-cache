import type { CacheFacade } from './modules/cache_facade/cache_facade';
import { CacheDefaultConfig } from './modules/cache_facade/models/cache_default_config';
import type { Options } from './modules/cache_facade/models/options';
import { RequestResult } from './modules/cache_facade/models/request_result';
import { CacheOrigin } from './modules/cache_facade/models/cache_origin';
import type { SweepReport } from './modules/cache_facade/models/sweep_report';
import { SecureCacheDependencies } from './modules/cache_facade/secure_cache_dependencies';
import { SecureCacheFactory } from './modules/cache_facade/secure_cache_factory';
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
    const dependencies =
      options.dependencies ??
      SecureCacheFactory.create({ defaultConfig: this.defaultConfig });

    this._cacheOrchestrator = dependencies.cacheOrchestrator;
    this._httpClient = dependencies.httpClient;
    this._keyManager = dependencies.keyManager;
    this._rootIntegrityValidator = dependencies.rootIntegrityValidator;
  }

  static testing(params: { dependencies: SecureCacheDependencies }): ReactSecureHttpCache {
    return new ReactSecureHttpCache({
      defaultConfig: new CacheDefaultConfig(),
      dependencies: params.dependencies,
    });
  }

  get(params: {
    endpoint: string;
    queryParams?: Record<string, any>;
    options?: Options;
  }): Promise<RequestResult> {
    return this._cacheOrchestrator.resolve(params);
  }

  async post(params: {
    endpoint: string;
    body: any;
    options?: Options;
  }): Promise<RequestResult> {
    const response = await this._httpClient.post({
      endpoint: params.endpoint,
      body: params.body,
      options: params.options,
    });

    return new RequestResult({
      statusCode: response.statusCode,
      headers: response.headers,
      body: response.body,
      cacheOrigin: CacheOrigin.network,
    });
  }

  async put(params: {
    endpoint: string;
    body: any;
    options?: Options;
  }): Promise<RequestResult> {
    const response = await this._httpClient.put({
      endpoint: params.endpoint,
      body: params.body,
      options: params.options,
    });

    return new RequestResult({
      statusCode: response.statusCode,
      headers: response.headers,
      body: response.body,
      cacheOrigin: CacheOrigin.network,
    });
  }

  async delete(params: {
    endpoint: string;
    options?: Options;
  }): Promise<RequestResult> {
    const response = await this._httpClient.delete({
      endpoint: params.endpoint,
      options: params.options,
    });

    return new RequestResult({
      statusCode: response.statusCode,
      headers: response.headers,
      body: response.body,
      cacheOrigin: CacheOrigin.network,
    });
  }

  async patch(params: {
    endpoint: string;
    body: any;
    options?: Options;
  }): Promise<RequestResult> {
    const response = await this._httpClient.patch({
      endpoint: params.endpoint,
      body: params.body,
      options: params.options,
    });

    return new RequestResult({
      statusCode: response.statusCode,
      headers: response.headers,
      body: response.body,
      cacheOrigin: CacheOrigin.network,
    });
  }

  configurePinning(pins: any[]): Promise<void> {
    return this._httpClient.configurePinning(pins);
  }

  saveCredential(params: { alias: string; value: string }): Promise<void> {
    return this._keyManager.saveCredential(params);
  }

  getCredential(alias: string): Promise<string | null> {
    return this._keyManager.getCredential(alias);
  }

  deleteAllCache(): Promise<void> {
    return this._cacheOrchestrator.deleteAllCache();
  }

  validateAllEntries(): Promise<SweepReport> {
    return this._cacheOrchestrator.validateAll();
  }

  isDeviceCompromised(): Promise<boolean> {
    return this._rootIntegrityValidator.isDeviceCompromised();
  }
}
