// Browser preview only: covers come straight from the catalogue or the bundled seed.
import type { ImageSource } from 'expo-image';
import { appleCoverUrl } from './apple';
import { coverUrl } from './catalog';
import { googleCoverUrl, googleVolumeCoverUrl } from './google';
import { seedCovers } from './seed';

export function coverSource(cover: string, large = false): ImageSource | number | null {
  const v = cover.slice(3);
  if (cover.startsWith('gb:')) return { uri: googleCoverUrl(v) };
  if (cover.startsWith('gv:')) return { uri: googleVolumeCoverUrl(v) };
  if (cover.startsWith('ap:')) return { uri: appleCoverUrl(v, large) };
  if (!cover.startsWith('ol:')) return null;
  return seedCovers()[v] ?? { uri: coverUrl(v, large ? 'L' : 'M') };
}
export async function keepCover(_cover: string) {}
export const readCoverData = (_name: string): string | null => null;
export const saveCoverData = (_name: string, _base64: string) => '';
