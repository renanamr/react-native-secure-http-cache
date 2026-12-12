import { Platform } from 'react-native';
import { CacheDefaultConfig } from './models/cache_default_config';
import { SecureCacheDependencies } from './secure_cache_dependencies';
import type { KeyManager } from '../key_management_module/key_manager';
import { AndroidKeystoreManager } from '../key_management_module/android_keystore_manager';
import { IosKeychainManager } from '../key_management_module/ios_keychain_manager';
import type { RootIntegrityValidator } from '../root_integrity_validator/root_integrity_validator';
import { AndroidRootDetector } from '../root_integrity_validator/android_root_detector';
import { IosJailbreakDetector } from '../root_integrity_validator/ios_jailbreak_detector';
import { HttpClientImpl } from '../http_client_module/http_client';
import { CryptographyEngineImpl } from '../cryptography_engine/cryptography_engine';
import { IntegrityAndExpirationValidatorImpl } from '../integrity_and_expiration_validator/integrity_and_expiration_validator';
import { CacheRepositoryImpl } from '../cache_repository/cache_repository';
import { CachePolicyEngineImpl } from '../cache_policy_engine/cache_policy_engine';
import { DataSerializerImpl } from '../data_serializer/data_serializer';
import { CacheOrchestratorImpl } from '../cache_orchestrator/cache_orchestrator';

export class SecureCacheFactory {
  private constructor() {}

  static create(params: { defaultConfig: CacheDefaultConfig }): SecureCacheDependencies {
    const keyManager = this.createKeyManager();
    const rootValidator = this.createRootValidator();

    const httpClient = new HttpClientImpl();

    const cryptoEngine = new CryptographyEngineImpl({
      keyManager,
    });

    const integrityValidator = new IntegrityAndExpirationValidatorImpl({
      cryptographyEngine: cryptoEngine,
    });

    const cacheRepository = new CacheRepositoryImpl({
      integrityAndExpirationValidator: integrityValidator,
    });

    const cachePolicyEngine = new CachePolicyEngineImpl(params.defaultConfig);

    const orchestrator = new CacheOrchestratorImpl({
      httpClient,
      cacheRepository,
      integrityAndExpirationValidator: integrityValidator,
      cachePolicyEngine,
      cryptographyEngine: cryptoEngine,
      dataSerializerAndClassifier: new DataSerializerImpl(),
    });

    return new SecureCacheDependencies({
      cacheOrchestrator: orchestrator,
      httpClient,
      keyManager,
      rootIntegrityValidator: rootValidator,
    });
  }

  private static createKeyManager(): KeyManager {
    if (Platform.OS === 'ios') {
      return new IosKeychainManager();
    }
    if (Platform.OS === 'android') {
      return new AndroidKeystoreManager();
    }
    return new AndroidKeystoreManager();
  }

  private static createRootValidator(): RootIntegrityValidator {
    if (Platform.OS === 'android') {
      return new AndroidRootDetector();
    }
    if (Platform.OS === 'ios') {
      return new IosJailbreakDetector();
    }
    return new AndroidRootDetector();
  }
}
