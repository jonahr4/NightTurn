// Google Books: the exact printing behind an ISBN, its cover, and a second set of reader ratings.
// Open Library stays the catalogue (works, editions, series, subjects); Google fills its gaps.
// Plain helpers only, so they can be tested without a network. The requests live in catalog.ts.
import { to13 } from './isbn';

export const GOOGLE_API = 'https://www.googleapis.com/books/v1';

/** Optional key for the Volumes API, set at build time. Without one the API shares a public daily quota that often runs out, and the app carries on with Open Library alone. */
export const googleKey = () => process.env.EXPO_PUBLIC_GOOGLE_BOOKS_KEY || '';

/**
 * The front cover Google has for one ISBN. Needs no key. When Google has no cover it answers with a small
 * PNG "image not available" picture (128x170); real covers are JPEGs about 300 wide at this size.
 */
export const googleCoverUrl = (isbn: string) => `https://books.google.com/books/content?vid=ISBN${isbn}&printsec=frontcover&img=1&zoom=1&fife=w400-h600`;

/** The front cover of one Google volume ('gv:<id>'): the one Google's own search shows. Needs no key. */
export const googleVolumeCoverUrl = (id: string) => `https://books.google.com/books/content?id=${encodeURIComponent(id)}&printsec=frontcover&img=1&zoom=1&fife=w600-h900`;

/**
 * Google's stand-ins for a missing cover, recognised by their size once loaded. There are two: a PNG
 * "image not available" (128x170) and a grey JPEG with striped bars (128x184). Real covers come back 300 or more wide.
 */
export const isGooglePlaceholder = (width: number, height: number) => width > 0 && width < 200 && height < 200;
export const isGoogleCover = (cover: string) => cover.startsWith('gb:') || cover.startsWith('gv:');

/** Width and height from the first bytes of a PNG or JPEG, or null when they can't be read. */
export function imageSize(b: Uint8Array): { width: number; height: number } | null {
  if (b.length >= 24 && b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47) {
    return { width: (b[16] << 24) | (b[17] << 16) | (b[18] << 8) | b[19], height: (b[20] << 24) | (b[21] << 16) | (b[22] << 8) | b[23] };
  }
  if (b.length < 4 || b[0] !== 0xff || b[1] !== 0xd8) return null;
  let i = 2;
  while (i + 9 < b.length) {
    if (b[i] !== 0xff) return null;
    const marker = b[i + 1];
    const len = (b[i + 2] << 8) | b[i + 3];
    // Start-of-frame markers carry the size (C0-CF, except DHT C4, JPG C8 and DAC CC).
    if (marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc) {
      return { height: (b[i + 5] << 8) | b[i + 6], width: (b[i + 7] << 8) | b[i + 8] };
    }
    i += 2 + len;
  }
  return null;
}

/** One printing as Google lists it. */
export type Volume = {
  id: string;
  title: string;
  authors: string[];
  publisher: string;
  year: string;
  pages: number;
  isbn: string;
  description: string;
  rating: number;
  ratings_count: number;
  hasCover: boolean;
  english: boolean;
  link: string;
  categories: string[];
};

export function toVolume(item: any): Volume | null {
  const v = item?.volumeInfo;
  if (!item?.id || !v?.title) return null;
  const ids: { type: string; identifier: string }[] = Array.isArray(v.industryIdentifiers) ? v.industryIdentifiers : [];
  const isbn13 = ids.find((x) => x.type === 'ISBN_13')?.identifier;
  const isbn10 = ids.find((x) => x.type === 'ISBN_10')?.identifier;
  const rating = Number(v.averageRating);
  const count = Number(v.ratingsCount);
  return {
    id: String(item.id),
    title: [v.title, v.subtitle].filter(Boolean).join(': '),
    authors: Array.isArray(v.authors) ? v.authors.map(String) : [],
    publisher: String(v.publisher || ''),
    year: /\d{4}/.exec(String(v.publishedDate || ''))?.[0] || '',
    pages: Number.isInteger(v.pageCount) && v.pageCount > 0 ? v.pageCount : 0,
    isbn: isbn13 || (isbn10 && to13(isbn10)) || '',
    description: String(v.description || ''),
    rating: rating > 0 && rating <= 5 ? rating : 0,
    ratings_count: Number.isInteger(count) && count > 0 ? count : 0,
    hasCover: !!(v.imageLinks?.thumbnail || v.imageLinks?.smallThumbnail),
    english: !v.language || v.language === 'en',
    link: String(v.canonicalVolumeLink || v.infoLink || `https://books.google.com/books?id=${item.id}`).replace(/^http:/, 'https:'),
    categories: Array.isArray(v.categories) ? v.categories.map(String) : [],
  };
}

export const toVolumes = (data: any): Volume[] => ((data?.items || []).map(toVolume).filter(Boolean) as Volume[]);

/** A Volumes API search URL, without the key (the key is added when the request is sent, so it never lands in the cache). */
export function volumesUrl(q: string, max = 10) {
  return `${GOOGLE_API}/volumes?q=${encodeURIComponent(q)}&maxResults=${max}&printType=books&projection=full`;
}

/** Where a book's reviews live on Goodreads. Its API closed in 2020, so the app links out instead of reading them. */
export function goodreadsUrl(b: { isbn?: string; title: string; author?: string }) {
  const q = b.isbn || [b.title.split(':')[0], (b.author || '').split(',')[0]].filter(Boolean).join(' ');
  return `https://www.goodreads.com/search?q=${encodeURIComponent(q.trim())}`;
}

/** One source's reader ratings, always named, so a 4.5 from two people is never passed off as the crowd's verdict. */
export type SourceRating = { source: 'Open Library' | 'Google Books'; average: number; count: number; url: string };

/** The ratings worth showing: one per source (the larger count wins), the most-rated source first. */
export function rankRatings(list: (SourceRating | null | undefined)[]): SourceRating[] {
  const sorted = (list.filter((r) => r && r.average > 0 && r.count > 0) as SourceRating[]).sort((a, b) => b.count - a.count);
  return sorted.filter((r, i) => sorted.findIndex((x) => x.source === r.source) === i);
}

/** Star counts from Open Library's ratings answer, 1 star first. */
export function starCounts(ratings: any): number[] | null {
  const c = ratings?.counts;
  if (!c) return null;
  const out = [1, 2, 3, 4, 5].map((n) => {
    const v = Number(c[n] ?? c[String(n)]);
    return Number.isInteger(v) && v > 0 ? v : 0;
  });
  return out.some(Boolean) ? out : null;
}
