import { CacheOrigin } from '../../cache_facade/models/cache_origin';

export interface CacheResultParams {
  json: any;
  origin: CacheOrigin;
}

export class CacheResult {
  readonly json: any;
  readonly origin: CacheOrigin;

  constructor(params: CacheResultParams) {
    this.json = params.json;
    this.origin = params.origin;
  }
}
