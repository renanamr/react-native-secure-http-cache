import type { KeyManager } from './key_manager';
import { SecretKeyRef } from './models/secret_key_ref';

export class AndroidKeystoreManager implements KeyManager {
  generateKey(_alias: string): Promise<SecretKeyRef> {
    throw new Error('Not implemented');
  }

  getKey(_alias: string): Promise<SecretKeyRef | null> {
    throw new Error('Not implemented');
  }

  saveCredential(_params: { alias: string; value: string }): Promise<void> {
    throw new Error('Not implemented');
  }

  getCredential(_alias: string): Promise<string | null> {
    throw new Error('Not implemented');
  }
}
