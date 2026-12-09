// The iCloud module, where this build has one: an iOS build with the iCloud capability.
// On the web, in Expo Go, or on a build without iCloud, there is no transport and no sync.
import { requireOptionalNativeModule } from 'expo';
import type { Transport } from './types';
import { wireTransport, type NativeSync } from './wire';

type Module = NativeSync & { isAvailable(): boolean };

export function cloudTransport(): Transport | null {
  const native = requireOptionalNativeModule<Module>('MarginaliaSync');
  if (!native?.isAvailable()) return null;
  return wireTransport(native);
}
