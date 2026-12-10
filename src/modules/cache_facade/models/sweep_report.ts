export interface SweepReportParams {
  checked: number;
  expiredRemoved: number;
  corruptedRemoved: number;
}

export class SweepReport {
  readonly checked: number;
  readonly expiredRemoved: number;
  readonly corruptedRemoved: number;

  constructor(params: SweepReportParams) {
    this.checked = params.checked;
    this.expiredRemoved = params.expiredRemoved;
    this.corruptedRemoved = params.corruptedRemoved;
  }
}
