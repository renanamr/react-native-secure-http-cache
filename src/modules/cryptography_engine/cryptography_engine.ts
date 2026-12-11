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

function getSubtleCrypto(): SubtleCrypto {
  if (typeof globalThis !== 'undefined' && globalThis.crypto && globalThis.crypto.subtle) {
    return globalThis.crypto.subtle;
  }
  try {
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const nodeCrypto = require('crypto');
    if (nodeCrypto.webcrypto && nodeCrypto.webcrypto.subtle) {
      return nodeCrypto.webcrypto.subtle;
    }
  } catch (_) {}
  if (typeof window !== 'undefined' && window.crypto && window.crypto.subtle) {
    return window.crypto.subtle;
  }
  throw new Error('Web Crypto API (subtle) is not available');
}

function getRandomValues(array: Uint8Array): Uint8Array {
  if (typeof globalThis !== 'undefined' && globalThis.crypto && typeof globalThis.crypto.getRandomValues === 'function') {
    return globalThis.crypto.getRandomValues(array);
  }
  try {
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const nodeCrypto = require('crypto');
    const bytes = nodeCrypto.randomBytes(array.length);
    array.set(bytes);
    return array;
  } catch (_) {}
  throw new Error('Random generator is not available');
}

function bytesToBase64(bytes: Uint8Array | number[]): string {
  const arr = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  if (typeof Buffer !== 'undefined') {
    return Buffer.from(arr).toString('base64');
  }
  if (typeof btoa === 'function') {
    let binary = '';
    for (let i = 0; i < arr.length; i++) {
      binary += String.fromCharCode(arr[i]!);
    }
    return btoa(binary);
  }
  throw new Error('Base64 encoding not available');
}

function base64ToBytes(base64: string): Uint8Array {
  if (typeof Buffer !== 'undefined') {
    return new Uint8Array(Buffer.from(base64, 'base64'));
  }
  if (typeof atob === 'function') {
    const binary = atob(base64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    return bytes;
  }
  throw new Error('Base64 decoding not available');
}

export class CryptographyEngineImpl implements CryptographyEngine {
  private readonly keyManager: KeyManager;

  constructor(params: { keyManager: KeyManager }) {
    this.keyManager = params.keyManager;
  }

  async generateNonce(): Promise<Uint8Array | number[]> {
    const nonce = new Uint8Array(12);
    getRandomValues(nonce);
    return Array.from(nonce);
  }

  private generateRandomKeyAlias(): string {
    const bytes = new Uint8Array(16);
    getRandomValues(bytes);
    const hex = Array.from(bytes)
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
    return `key_${Date.now()}_${hex}`;
  }

  private buildAad(params: {
    createdAt: Date;
    ttlSeconds: number;
    maxStorageSeconds: number;
    cacheKey: string;
  }): Uint8Array {
    const aadString = `${params.createdAt.getTime()}:${params.ttlSeconds}:${params.maxStorageSeconds}:${params.cacheKey}`;
    return new TextEncoder().encode(aadString);
  }

  private async getOrCreateSecretKey(keyAlias: string): Promise<CryptoKey> {
    await this.keyManager.generateKey(keyAlias);
    let storedKeyBase64 = await this.keyManager.getCredential(keyAlias);

    let keyBytes: Uint8Array;
    if (!storedKeyBase64 || storedKeyBase64.length === 0) {
      keyBytes = new Uint8Array(32);
      getRandomValues(keyBytes);
      storedKeyBase64 = bytesToBase64(keyBytes);
      await this.keyManager.saveCredential({ alias: keyAlias, value: storedKeyBase64 });
    } else {
      keyBytes = base64ToBytes(storedKeyBase64);
    }

    const subtle = getSubtleCrypto();
    return subtle.importKey(
      'raw',
      keyBytes,
      { name: 'AES-GCM' },
      false,
      ['encrypt', 'decrypt']
    );
  }

  async encrypt(params: {
    plainText: Uint8Array | number[];
    createdAt: Date;
    ttlSeconds: number;
    maxStorageSeconds: number;
    cacheKey: string;
  }): Promise<EncryptedPayload> {
    if (params.plainText === null || params.plainText === undefined) {
      throw new Error('plainText cannot be null or undefined');
    }
    if (!params.createdAt) {
      throw new Error('createdAt cannot be null or undefined');
    }
    if (params.cacheKey === null || params.cacheKey === undefined || params.cacheKey === '') {
      throw new Error('Cache key cannot be empty');
    }

    const keyAlias = this.generateRandomKeyAlias();
    const nonce = (await this.generateNonce()) as number[];
    const nonceUint8 = new Uint8Array(nonce);
    const secretKey = await this.getOrCreateSecretKey(keyAlias);
    const aad = this.buildAad(params);

    const plainTextUint8 =
      params.plainText instanceof Uint8Array
        ? params.plainText
        : new Uint8Array(params.plainText);

    const subtle = getSubtleCrypto();
    const encryptedBuffer = await subtle.encrypt(
      {
        name: 'AES-GCM',
        iv: nonceUint8,
        additionalData: aad,
        tagLength: 128,
      },
      secretKey,
      plainTextUint8
    );

    const encryptedArray = new Uint8Array(encryptedBuffer);
    const cipherText = Array.from(encryptedArray.slice(0, encryptedArray.length - 16));
    const authTag = Array.from(encryptedArray.slice(encryptedArray.length - 16));

    return new EncryptedPayload({
      cipherText,
      encryptNonce: nonce,
      authTag,
      keyAlias,
      algorithmId: 'AES-256-GCM',
    });
  }

  async decrypt(params: {
    payload: EncryptedPayload;
    createdAt: Date;
    ttlSeconds: number;
    maxStorageSeconds: number;
    cacheKey: string;
  }): Promise<Uint8Array | number[]> {
    if (!params.payload) {
      throw new Error('Payload cannot be null or undefined');
    }
    if (params.maxStorageSeconds < 0) {
      throw new Error('Max storage seconds cannot be negative');
    }
    if (!params.payload.authTag || params.payload.authTag.length !== 16) {
      throw new Error('Invalid authTag length');
    }
    if (!params.payload.encryptNonce || params.payload.encryptNonce.length !== 12) {
      throw new Error('Invalid encryptNonce length');
    }

    const keyAlias = params.payload.keyAlias;
    const storedKeyBase64 = await this.keyManager.getCredential(keyAlias);
    if (!storedKeyBase64) {
      throw new Error('KeyNotFoundError');
    }

    let secretKey: CryptoKey;
    try {
      const keyBytes = base64ToBytes(storedKeyBase64);
      const subtle = getSubtleCrypto();
      secretKey = await subtle.importKey(
        'raw',
        keyBytes,
        { name: 'AES-GCM' },
        false,
        ['encrypt', 'decrypt']
      );
    } catch {
      throw new Error('AuthenticationFailedError');
    }

    const aad = this.buildAad({
      createdAt: params.createdAt,
      ttlSeconds: params.ttlSeconds,
      maxStorageSeconds: params.maxStorageSeconds,
      cacheKey: params.cacheKey,
    });

    const cipherTextUint8 =
      params.payload.cipherText instanceof Uint8Array
        ? params.payload.cipherText
        : new Uint8Array(params.payload.cipherText);
    const authTagUint8 =
      params.payload.authTag instanceof Uint8Array
        ? params.payload.authTag
        : new Uint8Array(params.payload.authTag);
    const nonceUint8 =
      params.payload.encryptNonce instanceof Uint8Array
        ? params.payload.encryptNonce
        : new Uint8Array(params.payload.encryptNonce);

    const cipherTextWithTag = new Uint8Array(cipherTextUint8.length + authTagUint8.length);
    cipherTextWithTag.set(cipherTextUint8, 0);
    cipherTextWithTag.set(authTagUint8, cipherTextUint8.length);

    try {
      const subtle = getSubtleCrypto();
      const decryptedBuffer = await subtle.decrypt(
        {
          name: 'AES-GCM',
          iv: nonceUint8,
          additionalData: aad,
          tagLength: 128,
        },
        secretKey,
        cipherTextWithTag
      );

      return Array.from(new Uint8Array(decryptedBuffer));
    } catch {
      throw new Error('AuthenticationFailedError');
    }
  }

  async encryptEndpoint(params: {
    endpoint: string;
    queryParams?: Record<string, any>;
  }): Promise<string> {
    if (params.endpoint === null || params.endpoint === undefined) {
      throw new Error('Endpoint cannot be null or undefined');
    }
    const trimmed = String(params.endpoint).trim();
    if (trimmed === '') {
      throw new Error('Endpoint cannot be empty');
    }

    let parsedUrl: URL;
    try {
      parsedUrl = new URL(trimmed);
    } catch {
      throw new Error(`Invalid or insecure endpoint URL: ${params.endpoint}`);
    }

    if (parsedUrl.protocol.toLowerCase() !== 'https:') {
      throw new Error(`Invalid or insecure endpoint URL: ${params.endpoint}`);
    }

    if (!parsedUrl.hostname) {
      throw new Error(`Invalid or insecure endpoint URL: ${params.endpoint}`);
    }

    parsedUrl.hash = '';

    let normalizedEndpoint = parsedUrl.toString().replace(/\/+$/, '');

    let inputToHash = normalizedEndpoint;

    if (params.queryParams && Object.keys(params.queryParams).length > 0) {
      const sortedKeys = Object.keys(params.queryParams).sort();
      const queryString = sortedKeys
        .map((k) => `${k}=${params.queryParams![k]}`)
        .join('&');
      inputToHash = `${normalizedEndpoint}?${queryString}`;
    }

    const subtle = getSubtleCrypto();
    const encoder = new TextEncoder();
    const data = encoder.encode(inputToHash);
    const hashBuffer = await subtle.digest('SHA-256', data);
    const hashArray = Array.from(new Uint8Array(hashBuffer));
    return hashArray.map((b) => b.toString(16).padStart(2, '0')).join('');
  }
}
