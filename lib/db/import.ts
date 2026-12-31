// Bringing data in: the web app's library.json, this app's own JSON backups, and
// Goodreads CSV. Running any import twice adds nothing the second time.
import { cleanCover, cleanHistory, cleanMeta, cleanSeries, cleanSplits, isInt, need, olKey, round2, text, uid } from '../clean';
import { bookKey, goodreadsBooks } from '../csv';
import { dayOf, isDay } from '../dates';
import { BOOKS_GOAL_MAX, FONT_NAMES, isYear, LAP_MAX, LAP_MIN, LAP_PERCENTS, SHELVES, THEMES, type Book, type Library } from '../types';
import { one, run, transaction, type Db } from './driver';
import { readLibrary } from './read';
import { addBook, addNote, insertBook, insertSplits, setSetting } from './write';
import { CLOCK_FACES } from '../clockFace';
import { isLook } from '../../theme/custom';

export type ImportResult = { books: number; sessions: number; notes: number; skipped: number };

/** `saveCover` stores an embedded custom cover and returns its cover value. */
export function importLibrary(db: Db, data: any, saveCover?: (name: string, base64: string) => string): ImportResult {
  need(data && Array.isArray(data.books) && Array.isArray(data.laps), "That file isn't a NightTurn backup.");
  const result: ImportResult = { books: 0, sessions: 0, notes: 0, skipped: 0 };
  transaction(db, () => {
    const existing = readLibrary(db);
    const byId = new Map(existing.books.map((b) => [b.id, b]));
    const byKey = new Map(existing.books.map((b) => [bookKey(b.title, b.author), b]));
    const ids = new Map<string, string>(); // id in the file -> id in the database
    const incoming = new Map<string, any>();
    const fresh = new Set<string>();

    for (const raw of data.books) {
      const title = text(raw?.title);
      if (!title || typeof raw.id !== 'string' || !raw.id) {
        result.skipped++;
        continue;
      }
      const found = byId.get(raw.id) ?? byKey.get(bookKey(title, text(raw.author)));
      if (found) {
        // A book already here gains history it lacks; history it has is never replaced.
        const history = cleanHistory(raw.meta?.history);
        if (history && !found.meta?.history) {
          found.meta = { ...found.meta, history };
          run(db, 'UPDATE books SET meta = ? WHERE id = ?', [JSON.stringify(found.meta), found.id]);
        }
        ids.set(raw.id, found.id);
        incoming.set(found.id, raw);
        continue;
      }
      const total = isInt(raw.total_pages) ? raw.total_pages : 0;
      const page = isInt(raw.current_page) ? raw.current_page : 0;
      let cover = cleanCover(raw.cover);
      if (cover.startsWith('file:') && typeof raw.cover_data === 'string' && saveCover) cover = saveCover(cover.slice(5), raw.cover_data);
      const book: Book = {
        id: raw.id,
        title,
        author: text(raw.author),
        total_pages: total,
        current_page: total ? Math.min(page, total) : page,
        shelf: SHELVES.includes(raw.shelf) ? raw.shelf : 'want',
        rating: isInt(raw.rating, 0, 5) ? raw.rating : 0,
        cover,
        target_date: isDay(raw.target_date) ? raw.target_date : '',
        added: isDay(raw.added) ? raw.added : dayOf(),
        finished: isDay(raw.finished) ? raw.finished : '',
        meta: cleanMeta(raw.meta),
        series: cleanSeries(raw.series),
      };
      insertBook(db, book);
      byId.set(book.id, book);
      byKey.set(bookKey(book.title, book.author), book);
      ids.set(raw.id, book.id);
      fresh.add(book.id);
      result.books++;
    }

    const newestHere = new Map<string, string>();
    for (const l of existing.sessions) if ((newestHere.get(l.book_id) ?? '') < l.at) newestHere.set(l.book_id, l.at);
    const advanced = new Set<string>();

    for (const raw of data.laps) {
      const bookId = ids.get(raw?.book_id);
      const pages = raw?.pages;
      if (!bookId || typeof raw.id !== 'string' || !isInt(pages, 1) || Number.isNaN(Date.parse(raw.at))) {
        result.skipped++;
        continue;
      }
      if (one(db, 'SELECT 1 AS x FROM sessions WHERE id = ?', [raw.id])) continue;
      const at = new Date(raw.at).toISOString();
      const seconds = Number.isFinite(raw.seconds) && raw.seconds > 0 ? Math.round(raw.seconds) : null;
      run(db, 'INSERT INTO sessions (id, book_id, date, at, start_page, end_page, pages, seconds) VALUES (?,?,?,?,?,?,?,?)', [
        raw.id,
        bookId,
        isDay(raw.date) ? raw.date : dayOf(raw.at),
        at,
        isInt(raw.start_page) ? raw.start_page : null,
        isInt(raw.end_page) ? raw.end_page : null,
        pages,
        seconds,
      ]);
      const splits = cleanSplits(raw.splits, pages, seconds);
      if (splits) insertSplits(db, raw.id, splits.map((s) => ({ pages: s.pages, seconds: round2(s.seconds) })));
      if (at > (newestHere.get(bookId) ?? '')) advanced.add(bookId);
      result.sessions++;
    }

    // A later session from elsewhere (say, one that was stuck on another device)
    // brings the bookmark with it.
    for (const id of advanced) {
      const raw = incoming.get(id);
      if (!raw || fresh.has(id) || !isInt(raw.current_page)) continue;
      const total = byId.get(id)!.total_pages;
      run(db, 'UPDATE books SET current_page = ?, shelf = ?, finished = ? WHERE id = ?', [
        total ? Math.min(raw.current_page, total) : raw.current_page,
        SHELVES.includes(raw.shelf) ? raw.shelf : 'current',
        isDay(raw.finished) ? raw.finished : '',
        id,
      ]);
    }

    for (const raw of data.notes ?? []) {
      const bookId = ids.get(raw?.book_id);
      const body = text(raw?.text, 4000);
      if (!bookId || !body || typeof raw.id !== 'string' || Number.isNaN(Date.parse(raw.at))) {
        result.skipped++;
        continue;
      }
      if (one(db, 'SELECT 1 AS x FROM notes WHERE id = ?', [raw.id])) continue;
      run(db, 'INSERT INTO notes (id, book_id, session_id, kind, text, page, at, date) VALUES (?,?,?,?,?,?,?,?)', [
        raw.id,
        bookId,
        typeof raw.session_id === 'string' ? raw.session_id.slice(0, 60) : null,
        raw.kind === 'quote' ? 'quote' : 'note',
        body,
        isInt(raw.page) ? raw.page : null,
        new Date(raw.at).toISOString(),
        isDay(raw.date) ? raw.date : dayOf(raw.at),
      ]);
      result.notes++;
    }

    for (const work of data.hidden ?? []) if (olKey(work, 'W')) run(db, 'INSERT OR IGNORE INTO hidden (work) VALUES (?)', [work]);

    // Settings from a file never replace ones already chosen here.
    const has = (key: string) => !!one(db, 'SELECT 1 AS x FROM settings WHERE key = ?', [key]);
    const s = data.settings ?? {};
    if (!has('lap_pages') && isInt(s.lap_pages, LAP_MIN, LAP_MAX)) setSetting(db, 'lap_pages', s.lap_pages);
    if (!has('goals') && (s.goals?.books_year || s.goals?.pages_day)) setSetting(db, 'goals', { books_year: s.goals.books_year || 0, pages_day: s.goals.pages_day || 0, ...(isYear(s.goals.year) ? { year: s.goals.year } : {}), ...(isYear(s.goals.last?.year) && isInt(s.goals.last.books, 1, BOOKS_GOAL_MAX) ? { last: { year: s.goals.last.year, books: s.goals.last.books } } : {}) });
    if (!has('benchmark') && isInt(s.benchmark?.year, 1950, 3000) && isInt(s.benchmark?.books, 0, 1000)) setSetting(db, 'benchmark', { year: s.benchmark.year, books: s.benchmark.books, ...(s.benchmark.off === true ? { off: true } : {}), ...(s.benchmark.auto === true ? { auto: true } : {}) });
    if (!has('lap_unit') && (s.lap_unit === 'page' || s.lap_unit === 'percent')) setSetting(db, 'lap_unit', s.lap_unit);
    if (!has('lap_percent') && LAP_PERCENTS.includes(s.lap_percent)) setSetting(db, 'lap_percent', s.lap_percent);
    if (!has('goals') && (s.goals?.books_year || s.goals?.pages_day)) setSetting(db, 'goals', { books_year: s.goals.books_year || 0, pages_day: s.goals.pages_day || 0 });
    if (!has('benchmark') && isInt(s.benchmark?.year, 1950, 3000) && isInt(s.benchmark?.books, 0, 1000)) setSetting(db, 'benchmark', { year: s.benchmark.year, books: s.benchmark.books, ...(s.benchmark.off === true ? { off: true } : {}) });
    if (!has('theme') && THEMES.includes(s.theme)) setSetting(db, 'theme', s.theme);
    if (!has('font') && FONT_NAMES.includes(s.font)) setSetting(db, 'font', s.font);
    if (!has('clock_face') && CLOCK_FACES.includes(s.clock_face)) setSetting(db, 'clock_face', s.clock_face);
    if (!has('awake') && typeof s.awake === 'boolean') setSetting(db, 'awake', s.awake);
    if (!has('live_activity') && typeof s.live_activity === 'boolean') setSetting(db, 'live_activity', s.live_activity);
    if (!has('custom') && isLook(s.custom)) setSetting(db, 'custom', { base: s.custom.base, accent: s.custom.accent, text: s.custom.text });
  });
  return result;
}

const stableId = (s: string) => {
  let h = 5381;
  for (let i = 0; i < s.length; i++) h = ((h * 33) ^ s.charCodeAt(i)) >>> 0;
  return h.toString(36) + s.length.toString(36);
};

export function importGoodreads(db: Db, csv: string): ImportResult {
  const result: ImportResult = { books: 0, sessions: 0, notes: 0, skipped: 0 };
  transaction(db, () => {
    const found = goodreadsBooks(csv, readLibrary(db).books);
    for (const { review, ...b } of found) {
      const key = stableId(bookKey(b.title, b.author));
      const id = one(db, 'SELECT 1 AS x FROM books WHERE id = ?', [`gr${key}`]) ? uid('b') : `gr${key}`;
      addBook(db, { ...b, id });
      result.books++;
      if (review) {
        const day = b.finished || b.added || dayOf();
        addNote(db, { id: `grn${id}`, book_id: id, kind: 'note', text: review, page: null, at: `${day}T12:00:00.000Z`, date: day });
        result.notes++;
      }
    }
  });
  return result;
}

/** The whole library in the same shape the web app used, so it round-trips both ways. */
export function exportLibrary(lib: Library, readCover?: (name: string) => string | null) {
  return {
    app: 'marginalia',
    version: 3,
    exported_at: new Date().toISOString(),
    settings: lib.settings,
    books: lib.books.map((b) => {
      const data = b.cover.startsWith('file:') ? readCover?.(b.cover.slice(5)) : null;
      return data ? { ...b, cover_data: data } : b;
    }),
    laps: lib.sessions,
    notes: lib.notes,
    hidden: lib.hidden,
  };
}
