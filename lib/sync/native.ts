// The iCloud module, where this build has one: an iOS build with the iCloud capability.
// On the web, in Expo Go, or on a build without iCloud, there is no transport and no sync,
// and `cloudBuild()` says which of those it is.
import { requireOptionalNativeModule } from 'expo';
import Constants, { ExecutionEnvironment } from 'expo-constants';
import { Platform } from 'react-native';
import { cloudBuildOf, type CloudBuild } from './build';
import type { Transport } from './types';
import { wireTransport, type NativeSync } from './wire';

type Module = NativeSync & { isAvailable(): boolean };

const nativeModule = () => requireOptionalNativeModule<Module>('MarginaliaSync');

/** Whether this build can sync, and if not, why. */
export function cloudBuild(): CloudBuild {
  const native = nativeModule();
  return cloudBuildOf({
    os: Platform.OS,
    expoGo: Constants.executionEnvironment === ExecutionEnvironment.StoreClient,
    module: !!native,
    container: !!native?.isAvailable(),
  });
}

export function cloudTransport(): Transport | null {
  const native = nativeModule();
  if (!native?.isAvailable()) return null;
  return wireTransport(native);
}
