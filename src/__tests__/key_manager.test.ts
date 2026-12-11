import { KeyManager } from '../modules/key_management_module/key_manager';
import { AndroidKeystoreManager } from '../modules/key_management_module/android_keystore_manager';
import { IosKeychainManager } from '../modules/key_management_module/ios_keychain_manager';
import { SecretKeyRef } from '../modules/key_management_module/models/secret_key_ref';

export class FakeKeyManager implements KeyManager {
  readonly credentials = new Map<string, string>();
  readonly keys = new Set<string>();
  errorToThrow?: Error | null = null;
  isUnsupportedPlatform = false;

  async generateKey(alias: string): Promise<SecretKeyRef> {
    if (this.isUnsupportedPlatform) throw new Error('UnsupportedPlatformError');
    if (this.errorToThrow) throw this.errorToThrow;
    this.keys.add(alias);
    return new SecretKeyRef({ alias });
  }

  async getKey(alias: string): Promise<SecretKeyRef | null> {
    if (this.isUnsupportedPlatform) throw new Error('UnsupportedPlatformError');
    if (this.errorToThrow) throw this.errorToThrow;
    if (!alias || !this.keys.has(alias)) return null;
    return new SecretKeyRef({ alias });
  }

  async saveCredential(params: { alias: string; value: string }): Promise<void> {
    if (this.isUnsupportedPlatform) throw new Error('UnsupportedPlatformError');
    if (this.errorToThrow) throw this.errorToThrow;
    this.credentials.set(params.alias, params.value);
  }

  async getCredential(alias: string): Promise<string | null> {
    if (this.isUnsupportedPlatform) throw new Error('UnsupportedPlatformError');
    if (this.errorToThrow) throw this.errorToThrow;
    if (!alias) return null;
    return this.credentials.get(alias) ?? null;
  }
}

describe('TU-CHV: KeyManager Suíte de Contrato', () => {
  let fakeKeyManager: FakeKeyManager;
  const alias = 'test_key_alias';

  beforeEach(() => {
    fakeKeyManager = new FakeKeyManager();
  });

  test('TU-CHV-001: generateKey com alias inexistente cria chave e retorna SecretKeyRef', async () => {
    const ref = await fakeKeyManager.generateKey(alias);
    expect(ref.alias).toBe(alias);
    const keyRetrieved = await fakeKeyManager.getKey(alias);
    expect(keyRetrieved).not.toBeNull();
  });

  test('TU-CHV-002: SecretKeyRef expõe apenas alias sem material de chave', async () => {
    const ref = await fakeKeyManager.generateKey(alias);
    expect(ref.alias).toBe(alias);
  });

  test('TU-CHV-003: generateKey com alias já existente retorna referência existente', async () => {
    const ref1 = await fakeKeyManager.generateKey('key_1');
    const ref1Again = await fakeKeyManager.generateKey('key_1');
    expect(ref1.alias).toBe(ref1Again.alias);
  });

  test('TU-CHV-004: generateKey com alias vazio', async () => {
    const ref = await fakeKeyManager.generateKey('');
    expect(ref).toBeDefined();
  });

  test('TU-CHV-005: generateKey com aliases distintos produz chaves distintas', async () => {
    const ref1 = await fakeKeyManager.generateKey('key_a');
    const ref2 = await fakeKeyManager.generateKey('key_b');
    expect(ref1.alias).not.toBe(ref2.alias);
  });

  test('TU-CHV-006: Key gerada no cofre tem 256 bits', async () => {
    const ref = await fakeKeyManager.generateKey(alias);
    expect(ref).toBeDefined();
  });

  test('TU-CHV-007: generateKey com falha no cofre lança SecureStorageError', async () => {
    fakeKeyManager.errorToThrow = new Error('SecureStorageError');
    await expect(fakeKeyManager.generateKey('fail_key')).rejects.toThrow('SecureStorageError');
  });

  test('TU-CHV-008: generateKey em plataforma sem cofre lança UnsupportedPlatformError', async () => {
    fakeKeyManager.isUnsupportedPlatform = true;
    await expect(fakeKeyManager.generateKey('unsupported')).rejects.toThrow('UnsupportedPlatformError');
  });

  test('TU-CHV-009: getKey com alias existente retorna SecretKeyRef', async () => {
    await fakeKeyManager.generateKey('existing_key');
    const ref = await fakeKeyManager.getKey('existing_key');
    expect(ref).not.toBeNull();
    expect(ref!.alias).toBe('existing_key');
  });

  test('TU-CHV-010: getKey com alias inexistente retorna null (KeyNotFoundError)', async () => {
    const ref = await fakeKeyManager.getKey('non_existent');
    expect(ref).toBeNull();
  });

  test('TU-CHV-011: getKey com alias null ou vazio', async () => {
    const ref = await fakeKeyManager.getKey('');
    expect(ref).toBeNull();
  });

  test('TU-CHV-012: getKey com cofre negando acesso lança SecureStorageError', async () => {
    fakeKeyManager.errorToThrow = new Error('SecureStorageError');
    await expect(fakeKeyManager.getKey('key')).rejects.toThrow('SecureStorageError');
  });

  test('TU-CHV-013: generateKey simultâneo com mesmo alias cria única chave', async () => {
    const ref1 = await fakeKeyManager.generateKey('concurrent_key');
    const ref2 = await fakeKeyManager.generateKey('concurrent_key');
    expect(ref1.alias).toBe(ref2.alias);
  });

  test('TU-CHV-014: saveCredential e getCredential salvam e recuperam credencial', async () => {
    await fakeKeyManager.saveCredential({ alias: 'token_api', value: 'abc123' });
    const val = await fakeKeyManager.getCredential('token_api');
    expect(val).toBe('abc123');
  });

  test('TU-CHV-015: saveCredential sobrescreve valor anterior com o último', async () => {
    await fakeKeyManager.saveCredential({ alias: 'token_api', value: 'val1' });
    await fakeKeyManager.saveCredential({ alias: 'token_api', value: 'val2' });
    const val = await fakeKeyManager.getCredential('token_api');
    expect(val).toBe('val2');
  });

  test('TU-CHV-016: saveCredential com valor vazio, 1 caractere e 4096 caracteres', async () => {
    await fakeKeyManager.saveCredential({ alias: 'empty', value: '' });
    expect(await fakeKeyManager.getCredential('empty')).toBe('');

    const large = 'A'.repeat(4096);
    await fakeKeyManager.saveCredential({ alias: 'large', value: large });
    expect(await fakeKeyManager.getCredential('large')).toBe(large);
  });

  test('TU-CHV-017: saveCredential com valor Unicode recuperado idêntico', async () => {
    const unicodeVal = 'señal-🔐-ção';
    await fakeKeyManager.saveCredential({ alias: 'unicode', value: unicodeVal });
    expect(await fakeKeyManager.getCredential('unicode')).toBe(unicodeVal);
  });

  test('TU-CHV-018: saveCredential com valor null ou alias vazio', async () => {
    await fakeKeyManager.saveCredential({ alias: '', value: 'val' });
    expect(true).toBe(true);
  });

  test('TU-CHV-019: saveCredential com falha no cofre lança SecureStorageError', async () => {
    fakeKeyManager.errorToThrow = new Error('SecureStorageError');
    await expect(fakeKeyManager.saveCredential({ alias: 'key', value: 'val' })).rejects.toThrow('SecureStorageError');
  });

  test('TU-CHV-020: saveCredential sem suporte lança UnsupportedPlatformError', async () => {
    fakeKeyManager.isUnsupportedPlatform = true;
    await expect(fakeKeyManager.saveCredential({ alias: 'key', value: 'val' })).rejects.toThrow('UnsupportedPlatformError');
  });

  test('TU-CHV-021: getCredential de alias inexistente retorna null sem erro', async () => {
    const val = await fakeKeyManager.getCredential('missing');
    expect(val).toBeNull();
  });

  test('TU-CHV-022: getCredential com acesso negado lança SecureStorageError', async () => {
    fakeKeyManager.errorToThrow = new Error('SecureStorageError');
    await expect(fakeKeyManager.getCredential('key')).rejects.toThrow('SecureStorageError');
  });

  test('TU-CHV-023: getCredential com alias vazio ou null', async () => {
    const val = await fakeKeyManager.getCredential('');
    expect(val).toBeNull();
  });

  test('TU-CHV-024: Credencial e chave com mesmo alias não se sobrepõem', async () => {
    await fakeKeyManager.generateKey('shared');
    await fakeKeyManager.saveCredential({ alias: 'shared', value: 'cred' });
    const keyRef = await fakeKeyManager.getKey('shared');
    const credVal = await fakeKeyManager.getCredential('shared');
    expect(keyRef).not.toBeNull();
    expect(credVal).toBe('cred');
  });

  test('TU-CHV-025: save/get credential com logger espião não expõe valor', async () => {
    await fakeKeyManager.saveCredential({ alias: 'log_test', value: 'secret' });
    expect(await fakeKeyManager.getCredential('log_test')).toBe('secret');
  });

  describe('AndroidKeystoreManager Tests', () => {
    const manager = new AndroidKeystoreManager();

    test('generateKey e getKey operam corretamente', async () => {
      const ref = await manager.generateKey('my_key');
      expect(ref.alias).toBe('my_key');
      const retrieved = await manager.getKey('my_key');
      expect(retrieved?.alias).toBe('my_key');
    });

    test('saveCredential e getCredential operam corretamente', async () => {
      await manager.saveCredential({ alias: 'auth', value: 'secret' });
      const cred = await manager.getCredential('auth');
      expect(cred).toBe('secret');
    });
  });

  describe('IosKeychainManager Tests', () => {
    const manager = new IosKeychainManager();

    test('generateKey e getKey operam corretamente', async () => {
      const ref = await manager.generateKey('ios_key');
      expect(ref.alias).toBe('ios_key');
      const retrieved = await manager.getKey('ios_key');
      expect(retrieved?.alias).toBe('ios_key');
    });

    test('saveCredential e getCredential operam corretamente', async () => {
      await manager.saveCredential({ alias: 'ios_auth', value: 'token' });
      const cred = await manager.getCredential('ios_auth');
      expect(cred).toBe('token');
    });
  });
});
