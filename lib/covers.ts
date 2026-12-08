// Covers of shelved books are copied onto the phone, so shelves look right offline.
import * as DocumentPicker from 'expo-document-picker';
import { Directory, File, Paths } from 'expo-file-system';
import type { ImageSource } from 'expo-image';
import { uid } from './clean';
import { coverUrl } from './catalog';
import { seedCovers } from './seed';

const folder = () => {
  const dir = new Directory(Paths.document, 'covers');
  if (!dir.exists) dir.create({ intermediates: true, idempotent: true });
  return dir;
};
const olFile = (id: string) => new File(folder(), `ol-${id}.jpg`);

export function coverSource(cover: string): ImageSource | number | null {
  if (cover.startsWith('file:')) {
    const f = new File(folder(), cover.slice(5));
    return f.exists ? { uri: f.uri } : null;
  }
  if (!cover.startsWith('ol:')) return null;
  const id = cover.slice(3);
  const kept = olFile(id);
  if (kept.exists) return { uri: kept.uri };
  return seedCovers()[id] ?? { uri: coverUrl(id) };
}

const fetching = new Set<string>();
/** Keep a local copy of a catalogue cover. Quietly does nothing when offline. */
export async function keepCover(cover: string) {
  if (!cover.startsWith('ol:')) return;
  const id = cover.slice(3);
  if (fetching.has(id) || seedCovers()[id] || olFile(id).exists) return;
  fetching.add(id);
  try {
    await File.downloadFileAsync(coverUrl(id), olFile(id), { idempotent: true });
  } catch {
    // Try again another time.
  } finally {
    fetching.delete(id);
  }
}

/** Choose an image from Files. Uses the system picker, so no photo permission is needed. */
export async function pickCover(): Promise<string | null> {
  const res = await DocumentPicker.getDocumentAsync({ type: ['image/jpeg', 'image/png', 'image/webp'], copyToCacheDirectory: true });
  if (res.canceled) return null;
  const asset = res.assets[0];
  if ((asset.size ?? 0) > 8e6) throw new Error('That image is too large. Pick one under 8 MB.');
  const ext = /\.(png|webp|jpe?g)$/i.exec(asset.name)?.[1].toLowerCase() ?? 'jpg';
  const name = `${uid('c')}.${ext}`;
  await new File(asset.uri).copy(new File(folder(), name));
  return `file:${name}`;
}

export function readCoverData(name: string): string | null {
  const f = new File(folder(), name);
  return f.exists ? f.base64Sync() : null;
}

export function saveCoverData(name: string, base64: string): string {
  if (!/^[\w-]+\.(jpg|jpeg|png|webp)$/.test(name)) return '';
  new File(folder(), name).writeSync(base64, { encoding: 'base64' });
  return `file:${name}`;
}
