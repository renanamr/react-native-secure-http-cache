import { CacheOptions } from './cache_options';

export interface OptionsParams {
  cache?: CacheOptions;
  headers?: Record<string, any>;
  sendTimeout?: number;
  receiveTimeout?: number;
}

export class Options {
  readonly cache: CacheOptions;
  readonly headers?: Record<string, any>;
  readonly sendTimeout?: number;
  readonly receiveTimeout?: number;

  constructor(params: OptionsParams = {}) {
    this.cache = params.cache ?? new CacheOptions();
    this.headers = params.headers;
    this.sendTimeout = params.sendTimeout;
    this.receiveTimeout = params.receiveTimeout;
  }
}
