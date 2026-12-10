export interface HttpResponseParams {
  statusCode: number;
  headers: Record<string, string>;
  body: any;
}

export class HttpResponse {
  readonly statusCode: number;
  readonly headers: Record<string, string>;
  readonly body: any;

  constructor(params: HttpResponseParams) {
    this.statusCode = params.statusCode;
    this.headers = params.headers;
    this.body = params.body;
  }
}
