export interface SecretKeyRefParams {
  alias: string;
}

export class SecretKeyRef {
  readonly alias: string;

  constructor(params: SecretKeyRefParams) {
    this.alias = params.alias;
  }
}
