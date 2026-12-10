import type { RootIntegrityValidator } from './root_integrity_validator';

export class IosJailbreakDetector implements RootIntegrityValidator {
  isDeviceCompromised(): Promise<boolean> {
    throw new Error('Not implemented');
  }
}
