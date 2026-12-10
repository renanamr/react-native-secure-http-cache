export interface CacheableDataParams {
  rawBytes: Uint8Array | number[];
  contentType: string;
}

export class CacheableData {
  readonly rawBytes: Uint8Array | number[];
  readonly contentType: string;

  constructor(params: CacheableDataParams) {
    this.rawBytes = params.rawBytes;
    this.contentType = params.contentType;
  }
}
