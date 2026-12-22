// Sorting and filtering a shelf, modelled on how Goodreads lets you order "My Books": pick a column to
// sort by, pick it again to reverse it, and narrow the Read shelf by the year you read a book.
// Only the logic is borrowed; the look is the app's own.
import type { Book, Session, Shelf } from './types';

export type SortKey = 'activity' | 'added' | 'read' | 'title' | 'author' | 'series' | 'rating' | 'readers' | 'pages' | 'published';
export type Order = 'asc' | 'desc';
export type Length = 'any' | 'short' | 'medium' | 'long';
export type Stars = 'any' | '5' | '4' | 'unrated';
export type ShelfView = { sort: SortKey; order: Order; year: string; length: Length; stars: Stars };

export const SORT_NAMES: Record<SortKey, string> = {
  activity: 'Last read',
  added: 'Date added',
  read: 'Date read',
  title: 'Title',
  author: 'Author',
  series: 'Series',
  rating: 'My rating',
  readers: 'Readers’ rating',
  pages: 'Pages',
  published: 'Year published',
};

/** The sorts that make sense on each shelf, the shelf's own default first. */
export const SORTS: Record<Shelf, SortKey[]> = {
  current: ['activity', 'added', 'title', 'author', 'series', 'pages', 'readers', 'published'],
  want: ['added', 'title', 'author', 'series', 'readers', 'pages', 'published'],
  read: ['read', 'rating', 'title', 'author', 'series', 'readers', 'pages', 'published', 'added'],
};

/** Which way a sort runs when first picked: newest and highest first, names A to Z. */
export const NATURAL: Record<SortKey, Order> = { activity: 'desc', added: 'desc', read: 'desc', title: 'asc', author: 'asc', series: 'asc', rating: 'desc', readers: 'desc', pages: 'desc', published: 'desc' };

export const defaultView = (shelf: Shelf): ShelfView => ({ sort: SORTS[shelf][0], order: NATURAL[SORTS[shelf][0]], year: '', length: 'any', stars: 'any' });

/** Picking the sort already in use reverses it, as tapping a column heading again does on Goodreads. */
export function pickSort(v: ShelfView, sort: SortKey): ShelfView {
  return sort === v.sort ? { ...v, order: v.order === 'asc' ? 'desc' : 'asc' } : { ...v, sort, order: NATURAL[sort] };
}

/** What the order means for this sort, in words: "Newest first", "A to Z". */
export function orderWords(sort: SortKey, order: Order): string {
  if (sort === 'title' || sort === 'author' || sort === 'series') return order === 'asc' ? 'A to Z' : 'Z to A';
  if (sort === 'rating' || sort === 'readers') return order === 'desc' ? 'Highest first' : 'Lowest first';
  if (sort === 'pages') return order === 'desc' ? 'Longest first' : 'Shortest first';
  return order === 'desc' ? 'Newest first' : 'Oldest first';
}

export const LENGTHS: [Length, string][] = [['any', 'Any length'], ['short', 'Under 300 pages'], ['medium', '300 to 500'], ['long', 'Over 500']];
export const STARS: [Stars, string][] = [['any', 'Any rating'], ['5', '5 stars'], ['4', '4 and up'], ['unrated', 'Not rated']];

const lengthOk = (b: Book, l: Length) => l === 'any' || (b.total_pages > 0 && (l === 'short' ? b.total_pages < 300 : l === 'medium' ? b.total_pages <= 500 : b.total_pages > 500));
const starsOk = (b: Book, s: Stars) => s === 'any' || (s === 'unrated' ? !b.rating : s === '5' ? b.rating === 5 : b.rating >= 4);

/** The years books on this list were finished in, newest first. */
export const readYears = (books: Book[]) => [...new Set(books.map((b) => b.finished.slice(0, 4)).filter(Boolean))].sort().reverse();

/** How many filters are narrowing the list, for the button that opens them. */
export const filterCount = (v: ShelfView) => Number(!!v.year) + Number(v.length !== 'any') + Number(v.stars !== 'any');

export const surname = (author: string) => (author || '').split(',')[0].trim().split(/\s+/).pop() ?? '';

/** The books to show, filtered and in order. Books missing the sorted value go last either way. */
export function arrangeShelf(books: Book[], v: ShelfView, sessions: Pick<Session, 'book_id' | 'at'>[] = []): Book[] {
  const last = new Map<string, string>();
  for (const s of sessions) if (s.at > (last.get(s.book_id) ?? '')) last.set(s.book_id, s.at);
  const value = (b: Book): string | number | null => {
    switch (v.sort) {
      case 'activity':
        return last.get(b.id) || b.added || null;
      case 'added':
        return b.added || null;
      case 'read':
        return b.finished || null;
      case 'title':
        return b.title.replace(/^(the|a|an)\s+/i, '').toLowerCase();
      case 'author':
        return `${surname(b.author)} ${b.author}`.toLowerCase().trim() || null;
      case 'series':
        return b.series ? `${b.series.name.toLowerCase()}\u0000${String(b.series.position ?? 999).padStart(4, '0')}` : null;
      case 'rating':
        return b.rating || null;
      case 'readers':
        return b.meta?.rating || null;
      case 'pages':
        return b.total_pages || null;
      case 'published':
        return b.meta?.year || null;
    }
  };
  const sign = v.order === 'asc' ? 1 : -1;
  return books
    .filter((b) => (!v.year || b.finished.startsWith(v.year)) && lengthOk(b, v.length) && starsOk(b, v.stars))
    .map((b) => ({ b, k: value(b) }))
    .sort((x, y) => {
      if (x.k === null || y.k === null) return x.k === null ? (y.k === null ? 0 : 1) : -1;
      const c = typeof x.k === 'number' && typeof y.k === 'number' ? x.k - y.k : String(x.k).localeCompare(String(y.k));
      return c * sign || x.b.title.localeCompare(y.b.title);
    })
    .map((x) => x.b);
}
