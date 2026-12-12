import type { HttpResponse } from '../http_client_module/models/http_response';
import { CacheableData } from './models/cacheable_data';

export interface DataSerializer {
  toCacheable(httpResponse: HttpResponse): Promise<CacheableData>;
  fromCacheable(data: CacheableData): Promise<any>;
}

export class DataSerializerImpl implements DataSerializer {
  async toCacheable(httpResponse: HttpResponse): Promise<CacheableData> {
    if (!httpResponse) {
      throw new Error('httpResponse cannot be null or undefined');
    }

    try {
      const jsonText = JSON.stringify(httpResponse.body ?? null);
      const rawBytes = Array.from(new TextEncoder().encode(jsonText));

      return new CacheableData({
        rawBytes,
        contentType: 'application/json',
      });
    } catch (e: any) {
      throw new Error(`Erro na serialização: ${e?.message ?? e}`);
    }
  }

  async fromCacheable(data: CacheableData): Promise<any> {
    if (!data || !data.rawBytes || (Array.isArray(data.rawBytes) && data.rawBytes.length === 0) || (data.rawBytes instanceof Uint8Array && data.rawBytes.length === 0)) {
      throw new Error('Data or rawBytes cannot be empty');
    }

    try {
      const bytes =
        data.rawBytes instanceof Uint8Array
          ? data.rawBytes
          : new Uint8Array(data.rawBytes);

      const jsonText = new TextDecoder('utf-8', { fatal: true }).decode(bytes);
      return JSON.parse(jsonText);
    } catch (e: any) {
      throw new Error(`Erro na desserialização: ${e?.message ?? e}`);
    }
  }
}
