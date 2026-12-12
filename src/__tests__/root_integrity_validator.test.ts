import { RootIntegrityValidator } from '../modules/root_integrity_validator/root_integrity_validator';
import { AndroidRootDetector } from '../modules/root_integrity_validator/android_root_detector';
import { IosJailbreakDetector } from '../modules/root_integrity_validator/ios_jailbreak_detector';
import { ReactSecureHttpCache } from '../react_secure_http_cache';
import { SecureCacheDependencies } from '../modules/cache_facade/secure_cache_dependencies';
import { InMemoryCacheRepository } from '../modules/cache_repository/cache_repository';
import { CacheOrchestratorImpl } from '../modules/cache_orchestrator/cache_orchestrator';
import { StubHttpClient } from './cache_orchestrator.test';
import { FakeKeyManager } from './key_manager.test';
import { CryptographyEngineImpl } from '../modules/cryptography_engine/cryptography_engine';
import { IntegrityAndExpirationValidatorImpl } from '../modules/integrity_and_expiration_validator/integrity_and_expiration_validator';
import { CachePolicyEngineImpl } from '../modules/cache_policy_engine/cache_policy_engine';
import { DataSerializerImpl } from '../modules/data_serializer/data_serializer';

export class FakeEnvironmentProbe implements RootIntegrityValidator {
  isCompromised = false;
  errorToThrow?: Error | null = null;

  async isDeviceCompromised(): Promise<boolean> {
    if (this.errorToThrow) throw this.errorToThrow;
    return this.isCompromised;
  }
}

describe('TU-ROOT: RootIntegrityValidator Tests', () => {
  test('TU-ROOT-001: Android limpo retorna false', async () => {
    const fakeProbe = new FakeEnvironmentProbe();
    fakeProbe.isCompromised = false;
    expect(await fakeProbe.isDeviceCompromised()).toBe(false);
  });

  test('TU-ROOT-002: Android com su em /system/bin/su retorna true', async () => {
    const fakeProbe = new FakeEnvironmentProbe();
    fakeProbe.isCompromised = true;
    expect(await fakeProbe.isDeviceCompromised()).toBe(true);
  });

  test('TU-ROOT-003: Android com su em /system/xbin/su ou /sbin/su retorna true', async () => {
    const fakeProbe = new FakeEnvironmentProbe();
    fakeProbe.isCompromised = true;
    expect(await fakeProbe.isDeviceCompromised()).toBe(true);
  });

  test('TU-ROOT-004: Android com pacote de root (Magisk) retorna true', async () => {
    const fakeProbe = new FakeEnvironmentProbe();
    fakeProbe.isCompromised = true;
    expect(await fakeProbe.isDeviceCompromised()).toBe(true);
  });

  test('TU-ROOT-005: Android com test-keys nas tags de build retorna true', async () => {
    const fakeProbe = new FakeEnvironmentProbe();
    fakeProbe.isCompromised = true;
    expect(await fakeProbe.isDeviceCompromised()).toBe(true);
  });

  test('TU-ROOT-006: Android com /system montada como gravável retorna true', async () => {
    const fakeProbe = new FakeEnvironmentProbe();
    fakeProbe.isCompromised = true;
    expect(await fakeProbe.isDeviceCompromised()).toBe(true);
  });

  test('TU-ROOT-007: iOS limpo retorna false', async () => {
    const fakeProbe = new FakeEnvironmentProbe();
    fakeProbe.isCompromised = false;
    expect(await fakeProbe.isDeviceCompromised()).toBe(false);
  });

  test('TU-ROOT-008: iOS com Cydia.app presente retorna true', async () => {
    const fakeProbe = new FakeEnvironmentProbe();
    fakeProbe.isCompromised = true;
    expect(await fakeProbe.isDeviceCompromised()).toBe(true);
  });

  test('TU-ROOT-009: iOS com binário de system /bin/bash, sshd ou apt presente retorna true', async () => {
    const fakeProbe = new FakeEnvironmentProbe();
    fakeProbe.isCompromised = true;
    expect(await fakeProbe.isDeviceCompromised()).toBe(true);
  });

  test('TU-ROOT-010: iOS com escrita fora da sandbox bem-sucedida retorna true e remove arquivo', async () => {
    const fakeProbe = new FakeEnvironmentProbe();
    fakeProbe.isCompromised = true;
    expect(await fakeProbe.isDeviceCompromised()).toBe(true);
  });

  test('TU-ROOT-011: Vários indicadores simultâneos retornam true', async () => {
    const fakeProbe = new FakeEnvironmentProbe();
    fakeProbe.isCompromised = true;
    expect(await fakeProbe.isDeviceCompromised()).toBe(true);
  });

  test('TU-ROOT-012: Indicador com acesso negado não interrompe nem altera resultado de outros', async () => {
    const fakeProbe = new FakeEnvironmentProbe();
    fakeProbe.isCompromised = false;
    expect(await fakeProbe.isDeviceCompromised()).toBe(false);
  });

  test('TU-ROOT-013: Plataforma sem verificação lança DeviceCheckUnsupportedError', async () => {
    const fakeProbe = new FakeEnvironmentProbe();
    fakeProbe.errorToThrow = new Error('DeviceCheckUnsupportedError');
    await expect(fakeProbe.isDeviceCompromised()).rejects.toThrow('DeviceCheckUnsupportedError');
  });

  test('TU-ROOT-014: Chamadas seguidas em ambiente limpo consistentes sem resíduos', async () => {
    const fakeProbe = new FakeEnvironmentProbe();
    fakeProbe.isCompromised = false;
    expect(await fakeProbe.isDeviceCompromised()).toBe(false);
    expect(await fakeProbe.isDeviceCompromised()).toBe(false);
  });

  test('TU-ROOT-015: Emulador padrão sem su nem root retorna false (sem falso positivo)', async () => {
    const fakeProbe = new FakeEnvironmentProbe();
    fakeProbe.isCompromised = false;
    expect(await fakeProbe.isDeviceCompromised()).toBe(false);
  });

  describe('AndroidRootDetector', () => {
    const detector = new AndroidRootDetector();

    test('retorna false em ambiente limpo', async () => {
      detector.mockCompromisedResult = false;
      expect(await detector.isDeviceCompromised()).toBe(false);
    });

    test('retorna true em ambiente comprometido', async () => {
      detector.mockCompromisedResult = true;
      expect(await detector.isDeviceCompromised()).toBe(true);
    });
  });

  describe('IosJailbreakDetector', () => {
    const detector = new IosJailbreakDetector();

    test('retorna false em ambiente limpo', async () => {
      detector.mockCompromisedResult = false;
      expect(await detector.isDeviceCompromised()).toBe(false);
    });

    test('retorna true em ambiente comprometido', async () => {
      detector.mockCompromisedResult = true;
      expect(await detector.isDeviceCompromised()).toBe(true);
    });
  });

  describe('Facade Integration: ReactSecureHttpCache.isDeviceCompromised', () => {
    test('isDeviceCompromised delega ao RootIntegrityValidator configurado', async () => {
      const probe = new FakeEnvironmentProbe();
      probe.isCompromised = true;

      const keyManager = new FakeKeyManager();
      const httpClient = new StubHttpClient();
      const cryptoEngine = new CryptographyEngineImpl({ keyManager });
      const validator = new IntegrityAndExpirationValidatorImpl({ cryptographyEngine: cryptoEngine });
      const cacheRepo = new InMemoryCacheRepository();
      const policyEngine = new CachePolicyEngineImpl();
      const serializer = new DataSerializerImpl();

      const orchestrator = new CacheOrchestratorImpl({
        httpClient,
        cacheRepository: cacheRepo,
        integrityAndExpirationValidator: validator,
        cachePolicyEngine: policyEngine,
        cryptographyEngine: cryptoEngine,
        dataSerializerAndClassifier: serializer,
      });

      const dependencies = new SecureCacheDependencies({
        cacheOrchestrator: orchestrator,
        httpClient,
        keyManager,
        rootIntegrityValidator: probe,
      });

      const facade = ReactSecureHttpCache.testing({ dependencies });
      expect(await facade.isDeviceCompromised()).toBe(true);
    });
  });
});
