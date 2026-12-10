import type { RootIntegrityValidator } from './root_integrity_validator';

export class AndroidRootDetector implements RootIntegrityValidator {
  isDeviceCompromised(): Promise<boolean> {
    throw new Error('Not implemented');
  }
}
