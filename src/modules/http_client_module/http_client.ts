import { Options } from '../cache_facade/models/options';
import { HttpResponse } from './models/http_response';

export interface HttpClient {
  get(params: {
    endpoint: string;
    queryParams?: Record<string, any>;
    options?: Options;
  }): Promise<HttpResponse>;

  post(params: {
    endpoint: string;
    body?: any;
    options?: Options;
  }): Promise<HttpResponse>;

  put(params: {
    endpoint: string;
    body?: any;
    options?: Options;
  }): Promise<HttpResponse>;

  delete(params: {
    endpoint: string;
    options?: Options;
  }): Promise<HttpResponse>;

  patch(params: {
    endpoint: string;
    body?: any;
    options?: Options;
  }): Promise<HttpResponse>;

  configurePinning(pins: any[]): Promise<void>;
}

export type FetchFn = (url: string, init?: RequestInit) => Promise<Response>;

export class HttpClientImpl implements HttpClient {
  private fetchFn: FetchFn;
  private pinnedCertificates: any[] = [];

  constructor(client?: FetchFn) {
    this.fetchFn =
      client ??
      ((url: string, init?: RequestInit) => {
        if (typeof fetch !== 'function') {
          throw new Error('fetch API is not available in the current environment');
        }
        return fetch(url, init);
      });
  }

  async get(params: {
    endpoint: string;
    queryParams?: Record<string, any>;
    options?: Options;
  }): Promise<HttpResponse> {
    const url = this.buildUrl(params.endpoint, params.queryParams);
    const headers = this.buildHeaders(params.options);
    return this.sendRequest(url, { method: 'GET', headers }, params.options);
  }

  async post(params: {
    endpoint: string;
    body?: any;
    options?: Options;
  }): Promise<HttpResponse> {
    const url = this.buildUrl(params.endpoint);
    const headers = this.buildHeaders(params.options);
    const body = this.encodeBody(params.body);
    return this.sendRequest(url, { method: 'POST', headers, body }, params.options);
  }

  async put(params: {
    endpoint: string;
    body?: any;
    options?: Options;
  }): Promise<HttpResponse> {
    const url = this.buildUrl(params.endpoint);
    const headers = this.buildHeaders(params.options);
    const body = this.encodeBody(params.body);
    return this.sendRequest(url, { method: 'PUT', headers, body }, params.options);
  }

  async delete(params: {
    endpoint: string;
    options?: Options;
  }): Promise<HttpResponse> {
    const url = this.buildUrl(params.endpoint);
    const headers = this.buildHeaders(params.options);
    return this.sendRequest(url, { method: 'DELETE', headers }, params.options);
  }

  async patch(params: {
    endpoint: string;
    body?: any;
    options?: Options;
  }): Promise<HttpResponse> {
    const url = this.buildUrl(params.endpoint);
    const headers = this.buildHeaders(params.options);
    const body = this.encodeBody(params.body);
    return this.sendRequest(url, { method: 'PATCH', headers, body }, params.options);
  }

  async configurePinning(pins: any[]): Promise<void> {
    if (pins === null || pins === undefined) {
      throw new Error('Pins cannot be null or undefined');
    }
    this.pinnedCertificates = [...pins];
  }

  private buildUrl(endpoint: string, queryParams?: Record<string, any>): string {
    if (endpoint === null || endpoint === undefined) {
      throw new Error('Endpoint cannot be null or undefined');
    }
    const trimmed = String(endpoint).trim();
    if (trimmed === '') {
      throw new Error('Endpoint cannot be empty');
    }

    let parsedUrl: URL;
    try {
      parsedUrl = new URL(trimmed);
    } catch {
      throw new Error(`Invalid or insecure endpoint URL: ${endpoint}`);
    }

    if (parsedUrl.protocol.toLowerCase() !== 'https:') {
      throw new Error(`Invalid or insecure endpoint URL: ${endpoint}`);
    }

    if (!parsedUrl.hostname) {
      throw new Error(`Invalid or insecure endpoint URL: ${endpoint}`);
    }

    if (queryParams && Object.keys(queryParams).length > 0) {
      for (const [key, value] of Object.entries(queryParams)) {
        if (value !== undefined && value !== null) {
          parsedUrl.searchParams.append(key, String(value));
        }
      }
    }

    return parsedUrl.toString();
  }

  private buildHeaders(options?: Options): Record<string, string> {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json; charset=UTF-8',
      'Accept': 'application/json',
    };

    if (options?.headers) {
      for (const [key, value] of Object.entries(options.headers)) {
        const kStr = String(key);
        const vStr = String(value);
        if (kStr.includes('\r') || kStr.includes('\n') || vStr.includes('\r') || vStr.includes('\n')) {
          throw new Error('Header injection detected');
        }
        if (kStr && value !== undefined && value !== null) {
          headers[kStr] = vStr;
        }
      }
    }

    return headers;
  }

  private encodeBody(body?: any): string | undefined {
    if (body === null || body === undefined) return undefined;
    if (typeof body === 'string') return body;
    try {
      return JSON.stringify(body);
    } catch {
      throw new Error('Failed to encode request body to JSON');
    }
  }

  private decodeBody(text: string): any {
    if (!text || text.trim() === '') return null;
    try {
      return JSON.parse(text);
    } catch {
      return text;
    }
  }

  private getTimeoutMs(options?: Options): number {
    if (options?.receiveTimeout !== undefined && options.receiveTimeout < 0) {
      throw new Error('Receive timeout cannot be negative');
    }
    if (options?.sendTimeout !== undefined && options.sendTimeout < 0) {
      throw new Error('Send timeout cannot be negative');
    }
    if (options?.receiveTimeout !== undefined) {
      return options.receiveTimeout > 0 ? options.receiveTimeout : 30000;
    }
    return 30000;
  }

  private async sendRequest(
    url: string,
    init: RequestInit,
    options?: Options
  ): Promise<HttpResponse> {
    const timeoutMs = this.getTimeoutMs(options);
    const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const timeoutId = controller ? setTimeout(() => controller.abort(), timeoutMs) : null;

    try {
      const response = await this.fetchFn(url, {
        ...init,
        signal: controller ? controller.signal : undefined,
      });

      const responseText = await response.text();
      const body = this.decodeBody(responseText);

      const headers: Record<string, string> = {};
      if (response.headers && typeof (response.headers as any).forEach === 'function') {
        (response.headers as any).forEach((val: string, key: string) => {
          headers[key.toLowerCase()] = val;
        });
      } else if (response.headers) {
        for (const [key, val] of Object.entries(response.headers)) {
          headers[key.toLowerCase()] = String(val);
        }
      }

      return new HttpResponse({
        statusCode: response.status,
        headers,
        body,
      });
    } catch (e: any) {
      if (e instanceof Error && (e.name === 'AbortError' || e.message.includes('timeout'))) {
        throw new Error(`HTTP Request timed out: ${e.message}`);
      }
      throw new Error(`HTTP Request failed: ${e?.message ?? e}`);
    } finally {
      if (timeoutId) clearTimeout(timeoutId);
    }
  }
}
