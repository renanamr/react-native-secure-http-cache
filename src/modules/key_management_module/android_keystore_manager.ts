import type { KeyManager } from './key_manager';
import { SecretKeyRef } from './models/secret_key_ref';
import NativeSecureHttpCache from '../../NativeSecureHttpCache';

export class AndroidKeystoreManager implements KeyManager {
  private fallbackKeys = new Set<string>();
  private fallbackCredentials = new Map<string, string>();
  errorToThrow?: Error | null = null;
  isUnsupportedPlatform = false;

  async generateKey(alias: string): Promise<SecretKeyRef> {
    if (this.isUnsupportedPlatform) throw new Error('UnsupportedPlatformError');
    if (this.errorToThrow) throw this.errorToThrow;

    try {
      if (NativeSecureHttpCache?.generateKey) {
        const res = await NativeSecureHttpCache.generateKey(alias);
        return new SecretKeyRef({ alias: res.alias });
      }
    } catch (e: any) {
      if (e?.message?.includes('UnsupportedPlatform')) throw new Error('UnsupportedPlatformError');
      throw new Error('SecureStorageError');
    }

    this.fallbackKeys.add(alias);
    return new SecretKeyRef({ alias });
  }

  async getKey(alias: string): Promise<SecretKeyRef | null> {
    if (this.isUnsupportedPlatform) throw new Error('UnsupportedPlatformError');
    if (this.errorToThrow) throw this.errorToThrow;
    if (!alias) return null;

    try {
      if (NativeSecureHttpCache?.getKey) {
        const res = await NativeSecureHttpCache.getKey(alias);
        if (res && res.alias) {
          return new SecretKeyRef({ alias: res.alias });
        }
        return null;
      }
    } catch (e: any) {
      throw new Error('SecureStorageError');
    }

    if (this.fallbackKeys.has(alias)) {
      return new SecretKeyRef({ alias });
    }
    return null;
  }

  async saveCredential(params: { alias: string; value: string }): Promise<void> {
    if (this.isUnsupportedPlatform) throw new Error('UnsupportedPlatformError');
    if (this.errorToThrow) throw this.errorToThrow;

    try {
      if (NativeSecureHttpCache?.saveCredential) {
        await NativeSecureHttpCache.saveCredential(params.alias, params.value);
        return;
      }
    } catch (e: any) {
      throw new Error('SecureStorageError');
    }

    this.fallbackCredentials.set(params.alias, params.value);
  }

  async getCredential(alias: string): Promise<string | null> {
    if (this.isUnsupportedPlatform) throw new Error('UnsupportedPlatformError');
    if (this.errorToThrow) throw this.errorToThrow;
    if (!alias) return null;

    try {
      if (NativeSecureHttpCache?.getCredential) {
        const val = await NativeSecureHttpCache.getCredential(alias);
        return val;
      }
    } catch (e: any) {
      throw new Error('SecureStorageError');
    }

    return this.fallbackCredentials.get(alias) ?? null;
  }
}
