import type { Book } from './types';

/** The books of one series from every shelf, in series order. A book without a number goes last. */
export function seriesBooks(books: Book[], name: string): Book[] {
  const place = (b: Book) => b.series?.position ?? Number.MAX_VALUE;
  return books.filter((b) => b.series?.name === name).sort((a, b) => place(a) - place(b) || a.title.localeCompare(b.title));
}
