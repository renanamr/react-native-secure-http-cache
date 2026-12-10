import type { Options } from '../cache_facade/models/options';
import { HttpResponse } from './models/http_response';

export interface HttpClient {
  get(params: {
    endpoint: string;
    queryParams?: Record<string, any>;
    options?: Options;
  }): Promise<HttpResponse>;

  post(params: {
    endpoint: string;
    body: any;
    options?: Options;
  }): Promise<HttpResponse>;

  put(params: {
    endpoint: string;
    body: any;
    options?: Options;
  }): Promise<HttpResponse>;

  delete(params: {
    endpoint: string;
    options?: Options;
  }): Promise<HttpResponse>;

  patch(params: {
    endpoint: string;
    body: any;
    options?: Options;
  }): Promise<HttpResponse>;

  configurePinning(pins: any[]): Promise<void>;
}

export class HttpClientImpl implements HttpClient {
  constructor(_client?: any) {}

  get(_params: {
    endpoint: string;
    queryParams?: Record<string, any>;
    options?: Options;
  }): Promise<HttpResponse> {
    throw new Error('Not implemented');
  }

  post(_params: {
    endpoint: string;
    body: any;
    options?: Options;
  }): Promise<HttpResponse> {
    throw new Error('Not implemented');
  }

  put(_params: {
    endpoint: string;
    body: any;
    options?: Options;
  }): Promise<HttpResponse> {
    throw new Error('Not implemented');
  }

  delete(_params: {
    endpoint: string;
    options?: Options;
  }): Promise<HttpResponse> {
    throw new Error('Not implemented');
  }

  patch(_params: {
    endpoint: string;
    body: any;
    options?: Options;
  }): Promise<HttpResponse> {
    throw new Error('Not implemented');
  }

  configurePinning(_pins: any[]): Promise<void> {
    throw new Error('Not implemented');
  }
}
