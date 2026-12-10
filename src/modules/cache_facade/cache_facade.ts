import { Options } from './models/options';
import { RequestResult } from './models/request_result';
import { SweepReport } from './models/sweep_report';

export interface CacheFacade {
  get(params: {
    endpoint: string;
    queryParams?: Record<string, any>;
    options?: Options;
  }): Promise<RequestResult>;

  post(params: {
    endpoint: string;
    body: any;
    options?: Options;
  }): Promise<RequestResult>;

  put(params: {
    endpoint: string;
    body: any;
    options?: Options;
  }): Promise<RequestResult>;

  delete(params: {
    endpoint: string;
    options?: Options;
  }): Promise<RequestResult>;

  patch(params: {
    endpoint: string;
    body: any;
    options?: Options;
  }): Promise<RequestResult>;

  configurePinning(pins: any[]): Promise<void>;
  saveCredential(params: { alias: string; value: string }): Promise<void>;
  getCredential(alias: string): Promise<string | null>;
  deleteAllCache(): Promise<void>;
  validateAllEntries(): Promise<SweepReport>;
  isDeviceCompromised(): Promise<boolean>;
}
