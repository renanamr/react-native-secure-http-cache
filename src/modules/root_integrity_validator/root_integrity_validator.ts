export interface RootIntegrityValidator {
  isDeviceCompromised(): Promise<boolean>;
}
