export interface PinConfigParams {
  hostname: string;
  pins: string[];
  enforceOnSubdomains: boolean;
}

export class PinConfig {
  readonly hostname: string;
  readonly pins: string[];
  readonly enforceOnSubdomains: boolean;

  constructor(params: PinConfigParams) {
    this.hostname = params.hostname;
    this.pins = params.pins;
    this.enforceOnSubdomains = params.enforceOnSubdomains;
  }
}
