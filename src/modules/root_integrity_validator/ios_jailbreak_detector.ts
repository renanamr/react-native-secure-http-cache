import type { RootIntegrityValidator } from './root_integrity_validator';
import NativeSecureHttpCache from '../../NativeSecureHttpCache';

export class IosJailbreakDetector implements RootIntegrityValidator {
  errorToThrow?: Error | null = null;
  mockCompromisedResult?: boolean;

  async isDeviceCompromised(): Promise<boolean> {
    if (this.errorToThrow) throw this.errorToThrow;
    if (this.mockCompromisedResult !== undefined) return this.mockCompromisedResult;

    try {
      if (NativeSecureHttpCache?.isDeviceCompromised) {
        const res = await NativeSecureHttpCache.isDeviceCompromised();
        if (res !== undefined && res !== null) return res;
      }
    } catch (_) {}

    return false;
  }
}
