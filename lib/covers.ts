// Covers of shelved books are copied onto the phone, so shelves look right offline.
import { Directory, File, Paths } from 'expo-file-system';
import type { ImageSource } from 'expo-image';
import { appleCoverUrl } from './apple';
import { coverUrl } from './catalog';
import { googleCoverUrl, googleVolumeCoverUrl } from './google';
import { seedCovers } from './seed';

const folder = () => {
  const dir = new Directory(Paths.document, 'covers');
  if (!dir.exists) dir.create({ intermediates: true, idempotent: true });
  return dir;
};
/** Google answers a missing cover with a small PNG stand-in: anything this small is not a cover. */
const TOO_SMALL = 3000;

/** A short, stable file name for an Apple artwork path. */
function hash(s: string) {
  let h = 5381;
  for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) >>> 0;
  return h.toString(36);
}

/** Where a catalogue cover lives online, and the file it is kept in on the phone. */
function remote(cover: string, large = true): { url: string; file: string; google: boolean } | null {
  const v = cover.slice(3);
  if (cover.startsWith('ol:')) return { url: coverUrl(v, large ? 'L' : 'M'), file: `ol-${v}.jpg`, google: false };
  if (cover.startsWith('gb:')) return { url: googleCoverUrl(v), file: `gb-${v}.jpg`, google: true };
  if (cover.startsWith('gv:')) return { url: googleVolumeCoverUrl(v), file: `gv-${v}.jpg`, google: true };
  if (cover.startsWith('ap:')) return { url: appleCoverUrl(v, large), file: `ap-${hash(v)}.jpg`, google: false };
  return null;
}

export function coverSource(cover: string, large = false): ImageSource | number | null {
  if (cover.startsWith('file:')) {
    const f = new File(folder(), cover.slice(5));
    return f.exists ? { uri: f.uri } : null;
  }
  const r = remote(cover, large);
  if (!r) return null;
  const kept = new File(folder(), r.file);
  if (kept.exists) return { uri: kept.uri };
  return (cover.startsWith('ol:') && seedCovers()[cover.slice(3)]) || { uri: r.url };
}

const fetching = new Set<string>();
/** Keep a local copy of a catalogue cover. Quietly does nothing when offline. */
export async function keepCover(cover: string) {
  const r = remote(cover);
  if (!r || fetching.has(r.file) || (cover.startsWith('ol:') && seedCovers()[cover.slice(3)])) return;
  const file = new File(folder(), r.file);
  if (file.exists) return;
  fetching.add(r.file);
  try {
    // Open Library's medium image is what the shelves have always kept.
    const got = await File.downloadFileAsync(cover.startsWith('ol:') ? coverUrl(cover.slice(3)) : r.url, file, { idempotent: true });
    if (r.google && got.size < TOO_SMALL) got.delete();
  } catch {
    // Try again another time.
  } finally {
    fetching.delete(r.file);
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
