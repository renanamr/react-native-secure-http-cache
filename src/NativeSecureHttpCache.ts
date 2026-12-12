import { TurboModuleRegistry, type TurboModule } from 'react-native';

export interface Spec extends TurboModule {
  generateKey(alias: string): Promise<{ alias: string }>;
  getKey(alias: string): Promise<{ alias: string } | null>;
  saveCredential(alias: string, value: string): Promise<boolean>;
  getCredential(alias: string): Promise<string | null>;
  isDeviceCompromised(): Promise<boolean>;
}

export default TurboModuleRegistry.get<Spec>('SecureHttpCache');
