import { EncryptedPayload } from './models/encrypted_payload';
import type { KeyManager } from '../key_management_module/key_manager';

export interface CryptographyEngine {
  encrypt(params: {
    plainText: Uint8Array | number[];
    createdAt: Date;
    ttlSeconds: number;
    maxStorageSeconds: number;
    cacheKey: string;
  }): Promise<EncryptedPayload>;

  decrypt(params: {
    payload: EncryptedPayload;
    createdAt: Date;
    ttlSeconds: number;
    maxStorageSeconds: number;
    cacheKey: string;
  }): Promise<Uint8Array | number[]>;

  encryptEndpoint(params: {
    endpoint: string;
    queryParams?: Record<string, any>;
  }): Promise<string>;

  generateNonce(): Promise<Uint8Array | number[]>;
}

export class CryptographyEngineImpl implements CryptographyEngine {
  private readonly keyManager: KeyManager;

  constructor(params: { keyManager: KeyManager }) {
    this.keyManager = params.keyManager;
  }

  encrypt(_params: {
    plainText: Uint8Array | number[];
    createdAt: Date;
    ttlSeconds: number;
    maxStorageSeconds: number;
    cacheKey: string;
  }): Promise<EncryptedPayload> {
    throw new Error('Not implemented');
  }

  decrypt(_params: {
    payload: EncryptedPayload;
    createdAt: Date;
    ttlSeconds: number;
    maxStorageSeconds: number;
    cacheKey: string;
  }): Promise<Uint8Array | number[]> {
    throw new Error('Not implemented');
  }

  encryptEndpoint(_params: {
    endpoint: string;
    queryParams?: Record<string, any>;
  }): Promise<string> {
    throw new Error('Not implemented');
  }

  generateNonce(): Promise<Uint8Array | number[]> {
    throw new Error('Not implemented');
  }
}
