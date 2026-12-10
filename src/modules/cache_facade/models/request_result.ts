import { CacheOrigin } from './cache_origin';

export interface RequestResultParams {
  statusCode: number;
  headers: Record<string, string>;
  body: any;
  cacheOrigin: CacheOrigin;
}

export class RequestResult {
  readonly statusCode: number;
  readonly headers: Record<string, string>;
  readonly body: any;
  readonly cacheOrigin: CacheOrigin;

  constructor(params: RequestResultParams) {
    this.statusCode = params.statusCode;
    this.headers = params.headers;
    this.body = params.body;
    this.cacheOrigin = params.cacheOrigin;
  }
}
