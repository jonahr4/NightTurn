// The on-device recogniser, where this build has one: an iOS build with modules/marginalia-ocr.
// On Android, in Expo Go, or on the web there is no reader and the scan feature stays hidden.
import { requireOptionalNativeModule } from 'expo';
import { File } from 'expo-file-system';
import type { PageReader } from './ocr';
import type { OcrLine } from './words';

type Native = { isAvailable(): boolean; readPage(uri: string): Promise<OcrLine[]> };

export function pageReader(): PageReader | null {
  const native = requireOptionalNativeModule<Native>('MarginaliaOcr');
  return native?.isAvailable() ? { read: (uri) => native.readPage(uri) } : null;
}

export function removePhoto(uri: string) {
  const file = new File(uri);
  if (file.exists) file.delete();
}

export const canMeasure = () => pageReader() !== null;
