// Browser preview only: covers come straight from the catalogue or the bundled seed.
import type { ImageSource } from 'expo-image';
import { coverUrl } from './catalog';
import { seedCovers } from './seed';

export function coverSource(cover: string): ImageSource | number | null {
  if (!cover.startsWith('ol:')) return null;
  return seedCovers()[cover.slice(3)] ?? { uri: coverUrl(cover.slice(3)) };
}
export async function keepCover(_cover: string) {}
export async function pickCover(): Promise<string | null> {
  throw new Error('Cover images can be added on the phone.');
}
export const readCoverData = (_name: string): string | null => null;
export const saveCoverData = (_name: string, _base64: string) => '';
