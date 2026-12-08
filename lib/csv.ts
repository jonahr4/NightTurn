// Goodreads import, and the CSV and Markdown exports.
import { cleanMeta, cleanSeries, need } from './clean';
import { isDay } from './dates';
import type { Book, BookMeta, Library, Series, Shelf } from './types';

export function parseCSV(src: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let quoted = false;
  for (let i = 0; i < src.length; i++) {
    const c = src[i];
    if (quoted) {
      if (c === '"' && src[i + 1] === '"') {
        cell += '"';
        i++;
      } else if (c === '"') quoted = false;
      else cell += c;
    } else if (c === '"') quoted = true;
    else if (c === ',') {
      row.push(cell);
      cell = '';
    } else if (c === '\n') {
      row.push(cell);
      rows.push(row);
      row = [];
      cell = '';
    } else if (c !== '\r') cell += c;
  }
  if (cell || row.length) {
    row.push(cell);
    rows.push(row);
  }
  return rows;
}

/** Identity of a book across sources: title and author, ignoring series tags and punctuation. */
export const bookKey = (title: string, author: string) =>
  `${title}|${author}`
    .toLowerCase()
    .replace(/\s*\([^)]*#[^)]*\)/g, '')
    .normalize('NFKD')
    .replace(/[^\p{L}\p{N}|]/gu, '');

/** "Golden Son (Red Rising Saga, #2)" -> title and series. */
export function splitSeries(raw: string): { title: string; series?: Series } {
  const m = /^(.*?)\s*\(([^()]*?),?\s*#\s*([\d.]+)[^()]*\)\s*$/.exec(raw);
  if (!m || !m[1]) return { title: raw.replace(/\s*\([^)]*#[^)]*\)\s*$/, '') };
  return { title: m[1], series: cleanSeries({ name: m[2], position: m[3] }) };
}

export type GoodreadsBook = {
  title: string;
  author: string;
  total_pages: number;
  shelf: Shelf;
  rating: number;
  added: string;
  finished: string;
  meta?: BookMeta;
  series?: Series;
  review?: string;
};

/** Goodreads library export -> books not already on a shelf. */
export function goodreadsBooks(csv: string, existing: Pick<Book, 'title' | 'author' | 'meta'>[]): GoodreadsBook[] {
  const [head, ...rows] = parseCSV(csv.replace(/^﻿/, ''));
  const col = (name: string) => (head || []).indexOf(name);
  need(col('Title') >= 0 && col('Exclusive Shelf') >= 0, "That doesn't look like a Goodreads library export.");
  const seen = new Set(existing.map((b) => bookKey(b.title, b.author)));
  const isbns = new Set(existing.map((b) => b.meta?.isbn).filter(Boolean));
  const shelfMap: Record<string, Shelf> = { read: 'read', 'currently-reading': 'current', 'to-read': 'want' };
  const out: GoodreadsBook[] = [];
  for (const r of rows) {
    const get = (name: string) => (r[col(name)] || '').trim();
    const { title, series } = splitSeries(get('Title'));
    const author = get('Author').replace(/\s+/g, ' ');
    // Goodreads wraps ISBNs as ="978..." so spreadsheets keep the zeros.
    const isbn = (get('ISBN13') || get('ISBN')).replace(/[^0-9X]/gi, '').toUpperCase();
    if (!title || seen.has(bookKey(title, author)) || (isbn && isbns.has(isbn))) continue;
    seen.add(bookKey(title, author));
    if (isbn) isbns.add(isbn);
    const day = (v: string) => (isDay(v.replaceAll('/', '-')) ? v.replaceAll('/', '-') : '');
    const meta = cleanMeta({ isbn, year: Number.parseInt(get('Original Publication Year') || get('Year Published'), 10), publisher: get('Publisher') });
    const review = get('My Review')
      .replace(/<br\s*\/?>/gi, '\n')
      .replace(/<[^>]+>/g, '')
      .trim();
    out.push({
      title,
      author,
      total_pages: Number.parseInt(get('Number of Pages'), 10) || 0,
      shelf: shelfMap[get('Exclusive Shelf')] || 'want',
      rating: Math.min(5, Number.parseInt(get('My Rating'), 10) || 0),
      added: day(get('Date Added')),
      finished: day(get('Date Read')),
      ...(meta && { meta }),
      ...(series && { series }),
      ...(review && { review }),
    });
  }
  return out;
}

// A leading = + - @ would run as a formula when the file is opened in a spreadsheet.
const csvCell = (v: unknown) => {
  let s = String(v ?? '');
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return /[",\n\r]/.test(s) ? `"${s.replaceAll('"', '""')}"` : s;
};
const csvTable = (head: string[], rows: unknown[][]) => [head, ...rows].map((r) => r.map(csvCell).join(',')).join('\r\n') + '\r\n';

export function sessionsCSV(lib: Library) {
  const books = new Map(lib.books.map((b) => [b.id, b]));
  return csvTable(
    ['Date', 'Logged at (UTC)', 'Title', 'Author', 'Start page', 'End page', 'Pages', 'Seconds', 'Seconds per page', 'Lap splits (pages:seconds)'],
    lib.sessions.map((l) => {
      const b = books.get(l.book_id);
      return [l.date, l.at, b?.title, b?.author, l.start_page, l.end_page, l.pages, l.seconds, l.pace, (l.splits || []).map((x) => `${x.pages}:${x.seconds}`).join(' ')];
    }),
  );
}

/** Column names match Goodreads, so the file imports elsewhere. */
export function libraryCSV(lib: Library) {
  const shelf = { current: 'currently-reading', want: 'to-read', read: 'read' };
  return csvTable(
    ['Title', 'Author', 'ISBN13', 'My Rating', 'Number of Pages', 'Original Publication Year', 'Date Read', 'Date Added', 'Exclusive Shelf', 'Current page', 'Open Library work'],
    lib.books.map((b) => [
      b.series ? `${b.title} (${b.series.name}${b.series.position ? `, #${b.series.position}` : ''})` : b.title,
      b.author,
      b.meta?.isbn,
      b.rating,
      b.total_pages || '',
      b.meta?.year,
      b.finished.replaceAll('-', '/'),
      b.added.replaceAll('-', '/'),
      shelf[b.shelf],
      b.current_page,
      b.meta?.work,
    ]),
  );
}

export function notesMarkdown(lib: Library) {
  let out = '# Notes and quotes\n';
  for (const b of lib.books) {
    const mine = lib.notes.filter((n) => n.book_id === b.id);
    if (!mine.length) continue;
    out += `\n## ${b.title}${b.author ? `, ${b.author}` : ''}\n`;
    for (const n of mine) {
      const where = `${n.date}${n.page === null ? '' : `, p. ${n.page}`}`;
      out += n.kind === 'quote' ? `\n> ${n.text.replaceAll('\n', '\n> ')}\n>\n> (${where})\n` : `\n- ${where}: ${n.text.replaceAll('\n', '\n  ')}\n`;
    }
  }
  return out;
}
