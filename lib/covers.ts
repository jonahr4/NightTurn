// Covers of shelved books are copied onto the phone, so shelves look right offline.
import { Directory, File, Paths } from 'expo-file-system';
import type { ImageSource } from 'expo-image';
import { coverUrl } from './catalog';
import { googleCoverUrl } from './google';
import { seedCovers } from './seed';

const folder = () => {
  const dir = new Directory(Paths.document, 'covers');
  if (!dir.exists) dir.create({ intermediates: true, idempotent: true });
  return dir;
};
const olFile = (id: string) => new File(folder(), `ol-${id}.jpg`);
const gbFile = (isbn: string) => new File(folder(), `gb-${isbn}.jpg`);
/** Google answers a missing cover with a small PNG stand-in: anything this small is not a cover. */
const TOO_SMALL = 3000;

export function coverSource(cover: string, large = false): ImageSource | number | null {
  if (cover.startsWith('file:')) {
    const f = new File(folder(), cover.slice(5));
    return f.exists ? { uri: f.uri } : null;
  }
  if (cover.startsWith('gb:')) {
    const isbn = cover.slice(3);
    const kept = gbFile(isbn);
    return kept.exists ? { uri: kept.uri } : { uri: googleCoverUrl(isbn) };
  }
  if (!cover.startsWith('ol:')) return null;
  const id = cover.slice(3);
  const kept = olFile(id);
  if (kept.exists) return { uri: kept.uri };
  return seedCovers()[id] ?? { uri: coverUrl(id, large ? 'L' : 'M') };
}

const fetching = new Set<string>();
/** Keep a local copy of a catalogue cover. Quietly does nothing when offline. */
export async function keepCover(cover: string) {
  if (cover.startsWith('gb:')) return keepGoogleCover(cover.slice(3));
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

async function keepGoogleCover(isbn: string) {
  const file = gbFile(isbn);
  if (fetching.has(`gb${isbn}`) || file.exists) return;
  fetching.add(`gb${isbn}`);
  try {
    const got = await File.downloadFileAsync(googleCoverUrl(isbn), file, { idempotent: true });
    if (got.size < TOO_SMALL) got.delete();
  } catch {
    // Try again another time.
  } finally {
    fetching.delete(`gb${isbn}`);
  }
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
