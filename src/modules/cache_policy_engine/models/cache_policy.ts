export interface CachePolicyParams {
  saveCache: boolean;
  hasSensitiveData: boolean;
  ttl: number;
  maxStorage: number;
}

export class CachePolicy {
  readonly saveCache: boolean;
  readonly hasSensitiveData: boolean;
  readonly ttl: number;
  readonly maxStorage: number;

  constructor(params: CachePolicyParams) {
    this.saveCache = params.saveCache;
    this.hasSensitiveData = params.hasSensitiveData;
    this.ttl = params.ttl;
    this.maxStorage = params.maxStorage;
  }
}
