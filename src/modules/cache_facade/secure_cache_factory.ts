import { CacheDefaultConfig } from './models/cache_default_config';
import { SecureCacheDependencies } from './secure_cache_dependencies';
import type { KeyManager } from '../key_management_module/key_manager';
import type { RootIntegrityValidator } from '../root_integrity_validator/root_integrity_validator';

export class SecureCacheFactory {
  private constructor() {}

  static create(_params: { defaultConfig: CacheDefaultConfig }): SecureCacheDependencies {
    throw new Error('Not implemented');
  }

  private static createKeyManager(): KeyManager {
    throw new Error('Not implemented');
  }

  private static createRootValidator(): RootIntegrityValidator {
    throw new Error('Not implemented');
  }
}
