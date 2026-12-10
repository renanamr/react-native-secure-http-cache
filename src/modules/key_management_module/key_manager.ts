import { SecretKeyRef } from './models/secret_key_ref';

export interface KeyManager {
  generateKey(alias: string): Promise<SecretKeyRef>;
  getKey(alias: string): Promise<SecretKeyRef | null>;
  saveCredential(params: { alias: string; value: string }): Promise<void>;
  getCredential(alias: string): Promise<string | null>;
}
