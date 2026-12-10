export interface EncryptedPayloadParams {
  cipherText: Uint8Array | number[];
  encryptNonce: Uint8Array | number[];
  authTag: Uint8Array | number[];
  keyAlias: string;
  algorithmId: string;
}

export class EncryptedPayload {
  readonly cipherText: Uint8Array | number[];
  readonly encryptNonce: Uint8Array | number[];
  readonly authTag: Uint8Array | number[];
  readonly keyAlias: string;
  readonly algorithmId: string;

  constructor(params: EncryptedPayloadParams) {
    this.cipherText = params.cipherText;
    this.encryptNonce = params.encryptNonce;
    this.authTag = params.authTag;
    this.keyAlias = params.keyAlias;
    this.algorithmId = params.algorithmId;
  }
}
