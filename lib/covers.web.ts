// Browser preview only: covers come straight from the catalogue or the bundled seed.
import type { ImageSource } from 'expo-image';
import { coverUrl } from './catalog';
import { googleCoverUrl } from './google';
import { seedCovers } from './seed';

export function coverSource(cover: string, large = false): ImageSource | number | null {
  if (cover.startsWith('gb:')) return { uri: googleCoverUrl(cover.slice(3)) };
  if (!cover.startsWith('ol:')) return null;
  return seedCovers()[cover.slice(3)] ?? { uri: coverUrl(cover.slice(3), large ? 'L' : 'M') };
}
export async function keepCover(_cover: string) {}
export const readCoverData = (_name: string): string | null => null;
export const saveCoverData = (_name: string, _base64: string) => '';
