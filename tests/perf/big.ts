// A large synthetic library, for performance tests only. Never seed data, never the
// reader's: ten years of nightly reading, thousands of books, tens of thousands of sessions.
import type { Db } from '../../lib/db/driver';
import { memoryDb } from '../sqlite';

/** Deterministic pseudo-random numbers, so timings compare run to run. */
function rng(seed = 7) {
  let s = seed;
  return () => ((s = (s * 1103515245 + 12345) % 2147483648) / 2147483648);
}

export function bigLibrary({ books = 3000, years = 10, perNight = 1.1, notes = 5000 } = {}): Db & { close(): void } {
  const db = memoryDb();
  const r = rng();
  const start = Date.UTC(2026 - years, 0, 1);
  db.withTransactionSync(() => {
    for (let i = 0; i < books; i++) {
      const shelf = i < books - 40 ? 'read' : i < books - 5 ? 'want' : 'current';
      const added = new Date(start + (i / books) * years * 365 * 864e5).toISOString().slice(0, 10);
      db.runSync(
        'INSERT INTO books (id, title, author, total_pages, current_page, shelf, added, finished, series_name, series_position) VALUES (?,?,?,?,?,?,?,?,?,?)',
        [`b${i}`, `Book ${i} ${'with a long title '.repeat(i % 5)}`, `Author ${i % 400}`, 200 + Math.floor(r() * 600), 0, shelf, added, shelf === 'read' ? added : '', i % 7 ? null : `Series ${i % 90}`, i % 7 ? null : (i % 12) + 1],
      );
    }
    let n = 0;
    const nights = years * 365;
    for (let d = 0; d < nights; d++) {
      const count = Math.floor(perNight + r());
      for (let k = 0; k < count; k++) {
        const at = new Date(start + d * 864e5 + (21 + k) * 36e5);
        const laps = 1 + Math.floor(r() * 5);
        const pages = laps * 10;
        const seconds = Math.round(pages * (50 + r() * 40));
        const id = `s${n++}`;
        const book = `b${Math.min(books - 1, Math.floor((d / nights) * (books - 40)))}`;
        db.runSync('INSERT INTO sessions (id, book_id, date, at, start_page, end_page, pages, seconds) VALUES (?,?,?,?,?,?,?,?)', [id, book, at.toISOString().slice(0, 10), at.toISOString(), 0, pages, pages, seconds]);
        for (let l = 0; l < laps; l++) db.runSync('INSERT INTO laps (session_id, idx, pages, seconds) VALUES (?,?,?,?)', [id, l, 10, seconds / laps]);
      }
    }
    for (let i = 0; i < notes; i++) {
      const at = new Date(start + r() * years * 365 * 864e5).toISOString();
      db.runSync('INSERT INTO notes (id, book_id, kind, text, at, date) VALUES (?,?,?,?,?,?)', [`n${i}`, `b${i % books}`, i % 3 ? 'note' : 'quote', 'A line worth keeping. '.repeat(1 + (i % 6)), at, at.slice(0, 10)]);
    }
  });
  return db;
}

export function time<T>(fn: () => T, runs = 3): { ms: number; out: T } {
  let out!: T;
  let best = Infinity;
  for (let i = 0; i < runs; i++) {
    const t = performance.now();
    out = fn();
    best = Math.min(best, performance.now() - t);
  }
  return { ms: Math.round(best * 10) / 10, out };
}
