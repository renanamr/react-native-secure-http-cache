import type { HttpResponse } from '../http_client_module/models/http_response';
import { CacheableData } from './models/cacheable_data';

export interface DataSerializer {
  toCacheable(httpResponse: HttpResponse): Promise<CacheableData>;
  fromCacheable(data: CacheableData): Promise<any>;
}

export class DataSerializerImpl implements DataSerializer {
  constructor() {}

  toCacheable(_httpResponse: HttpResponse): Promise<CacheableData> {
    throw new Error('Not implemented');
  }

  fromCacheable(_data: CacheableData): Promise<any> {
    throw new Error('Not implemented');
  }
}
