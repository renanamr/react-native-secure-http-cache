import type { CacheOrchestrator } from '../cache_orchestrator/cache_orchestrator';
import type { HttpClient } from '../http_client_module/http_client';
import type { KeyManager } from '../key_management_module/key_manager';
import type { RootIntegrityValidator } from '../root_integrity_validator/root_integrity_validator';

export interface SecureCacheDependenciesParams {
  cacheOrchestrator: CacheOrchestrator;
  httpClient: HttpClient;
  keyManager: KeyManager;
  rootIntegrityValidator: RootIntegrityValidator;
}

export class SecureCacheDependencies {
  readonly cacheOrchestrator: CacheOrchestrator;
  readonly httpClient: HttpClient;
  readonly keyManager: KeyManager;
  readonly rootIntegrityValidator: RootIntegrityValidator;

  constructor(params: SecureCacheDependenciesParams) {
    this.cacheOrchestrator = params.cacheOrchestrator;
    this.httpClient = params.httpClient;
    this.keyManager = params.keyManager;
    this.rootIntegrityValidator = params.rootIntegrityValidator;
  }
}
