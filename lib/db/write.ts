// Every change to the library. Each function is one transaction that either applies
// completely or throws and changes nothing. Rules match the web app's.
import { checkRange, checkSeconds, cleanCover, cleanMeta, cleanSeries, cleanSplits, isInt, need, olKey, text } from '../clean';
import { dayOf, isDay } from '../dates';
import { BOOKS_GOAL_MAX, FONT_NAMES, LAP_MAX, LAP_MIN, LAP_PERCENTS, PAGES_GOAL_MAX, SHELVES, type Book, type FontName, type BookMeta, type LapUnit, type NoteKind, type Series, type Settings, type Shelf, type Split } from '../types';
import { pastGoal } from '../goals';
import { one, run, transaction, type Db } from './driver';
import { readSettings, toBook } from './read';
import { CLOCK_FACES, type ClockFaceName } from '../clockFace';

export function getBook(db: Db, id: string): Book {
  const row = one<any>(db, 'SELECT * FROM books WHERE id = ?', [id]);
  need(row, 'That book no longer exists.');
  return toBook(row);
}

function saveBook(db: Db, b: Book) {
  run(
    db,
    `UPDATE books SET title=?, author=?, total_pages=?, current_page=?, shelf=?, rating=?, cover=?,
      target_date=?, added=?, finished=?, series_name=?, series_position=?, meta=? WHERE id=?`,
    [b.title, b.author, b.total_pages, b.current_page, b.shelf, b.rating, b.cover, b.target_date, b.added, b.finished, b.series?.name ?? null, b.series?.position ?? null, b.meta ? JSON.stringify(b.meta) : null, b.id],
  );
}

export function insertBook(db: Db, b: Book) {
  run(
    db,
    `INSERT INTO books (id,title,author,total_pages,current_page,shelf,rating,cover,target_date,added,finished,series_name,series_position,meta)
     VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
    [b.id, b.title, b.author, b.total_pages, b.current_page, b.shelf, b.rating, b.cover, b.target_date, b.added, b.finished, b.series?.name ?? null, b.series?.position ?? null, b.meta ? JSON.stringify(b.meta) : null],
  );
}

const markFinished = (book: Book, day: string) => {
  book.shelf = 'read';
  book.finished = day;
};
const reopenIfUnfinished = (book: Book) => {
  if (book.shelf === 'read' && book.total_pages && book.current_page < book.total_pages) {
    book.shelf = 'current';
    book.finished = '';
  }
};

export function insertSplits(db: Db, sessionId: string, splits: Split[]) {
  splits.forEach((s, i) => run(db, 'INSERT INTO laps (session_id, idx, pages, seconds) VALUES (?,?,?,?)', [sessionId, i, s.pages, s.seconds]));
}

const hasLater = (db: Db, bookId: string, at: string) => !!one(db, 'SELECT 1 AS x FROM sessions WHERE book_id = ? AND at > ? LIMIT 1', [bookId, at]);

export type NewSession = { id: string; book_id: string; at: string; date?: string; start_page: number; end_page: number; seconds: number | null; splits?: Split[] | null };

export function logSession(db: Db, s: NewSession) {
  transaction(db, () => {
    need(s.id, 'Missing session.');
    if (one(db, 'SELECT 1 AS x FROM sessions WHERE id = ?', [s.id])) return;
    const book = getBook(db, s.book_id);
    checkRange(book.total_pages, s.start_page, s.end_page);
    const seconds = s.seconds === null ? null : Math.round(s.seconds);
    checkSeconds(seconds);
    need(!Number.isNaN(Date.parse(s.at)), 'Bad session time.');
    const at = new Date(s.at).toISOString();
    const date = isDay(s.date) ? s.date : dayOf(s.at);
    const pages = s.end_page - s.start_page;
    const isLatest = !hasLater(db, book.id, at);
    run(db, 'INSERT INTO sessions (id, book_id, date, at, start_page, end_page, pages, seconds) VALUES (?,?,?,?,?,?,?,?)', [s.id, book.id, date, at, s.start_page, s.end_page, pages, seconds]);
    const splits = cleanSplits(s.splits, pages, seconds);
    if (splits) insertSplits(db, s.id, splits);
    // A back-dated entry must not drag the bookmark backwards.
    if (isLatest) {
      book.current_page = s.end_page;
      if (book.total_pages && s.end_page >= book.total_pages) markFinished(book, date);
      else if (book.shelf === 'want') book.shelf = 'current';
      saveBook(db, book);
    }
  });
}

type SessionRow = { id: string; book_id: string; date: string; at: string; start_page: number | null; end_page: number | null; pages: number; seconds: number | null };

/** `splits` are the laps as corrected (empty for none), and must add up. Left out, the recorded ones stay while they still fit. */
export function editSession(db: Db, id: string, patch: { start_page: number; end_page: number; seconds: number | null; splits?: Split[] }) {
  transaction(db, () => {
    const lap = one<SessionRow>(db, 'SELECT * FROM sessions WHERE id = ?', [id]);
    need(lap, 'That session no longer exists.');
    const book = getBook(db, lap.book_id);
    const { start_page, end_page } = patch;
    checkRange(book.total_pages, start_page, end_page);
    const secs = patch.seconds === null ? null : Math.round(patch.seconds);
    checkSeconds(secs);
    const pages = end_page - start_page;
    const isLatest = !hasLater(db, lap.book_id, lap.at);
    run(db, 'UPDATE sessions SET start_page=?, end_page=?, pages=?, seconds=? WHERE id=?', [start_page, end_page, pages, secs, id]);
    if (patch.splits) {
      const splits = cleanSplits(patch.splits, pages, secs);
      need(splits || !patch.splits.length, 'The laps do not add up to the session.');
      run(db, 'DELETE FROM laps WHERE session_id = ?', [id]);
      if (splits) insertSplits(db, id, splits);
    } else if (pages !== lap.pages || secs !== lap.seconds) {
      // Changing pages or time makes the recorded splits untrue, so they go.
      run(db, 'DELETE FROM laps WHERE session_id = ?', [id]);
    }
    if (isLatest && lap.end_page != null && book.current_page === lap.end_page && lap.end_page !== end_page) {
      book.current_page = end_page;
      if (book.total_pages && end_page >= book.total_pages) markFinished(book, lap.date);
      else reopenIfUnfinished(book);
      saveBook(db, book);
    }
  });
}

export function deleteSession(db: Db, id: string) {
  transaction(db, () => {
    const lap = one<SessionRow>(db, 'SELECT * FROM sessions WHERE id = ?', [id]);
    if (!lap) return;
    run(db, 'DELETE FROM sessions WHERE id = ?', [id]);
    run(db, 'UPDATE notes SET session_id = NULL WHERE session_id = ?', [id]);
    if (lap.end_page == null || lap.start_page == null) return;
    const book = getBook(db, lap.book_id);
    // Roll back only if the bookmark still sits where this session left it.
    const elsewhere = one(db, 'SELECT 1 AS x FROM sessions WHERE book_id = ? AND end_page = ? LIMIT 1', [book.id, lap.end_page]);
    if (book.current_page === lap.end_page && !elsewhere) {
      book.current_page = lap.start_page;
      reopenIfUnfinished(book);
      saveBook(db, book);
    }
  });
}

export type NewBook = {
  id: string;
  title: string;
  author?: string;
  total_pages?: number;
  shelf?: Shelf;
  rating?: number;
  cover?: string;
  added?: string;
  finished?: string;
  meta?: BookMeta;
  series?: Series;
};

export function addBook(db: Db, b: NewBook) {
  transaction(db, () => {
    need(b.id, 'Missing book.');
    if (one(db, 'SELECT 1 AS x FROM books WHERE id = ?', [b.id])) return;
    const title = text(b.title);
    need(title, 'A book needs a title.');
    const total = b.total_pages || 0;
    need(isInt(total), 'Total pages must be a whole number.');
    const shelf = b.shelf && SHELVES.includes(b.shelf) ? b.shelf : 'want';
    const book: Book = {
      id: b.id,
      title,
      author: text(b.author),
      total_pages: total,
      current_page: shelf === 'read' ? total : 0,
      shelf,
      rating: isInt(b.rating, 0, 5) ? b.rating : 0,
      cover: cleanCover(b.cover),
      target_date: '',
      added: isDay(b.added) ? b.added : dayOf(),
      finished: shelf === 'read' && isDay(b.finished) ? b.finished : '',
      meta: cleanMeta(b.meta),
      series: cleanSeries(b.series),
    };
    insertBook(db, book);
    // Adding a book back is a change of mind about having dismissed it.
    if (book.meta?.work) run(db, 'DELETE FROM hidden WHERE work = ?', [book.meta.work]);
  });
}

export type BookPatch = Partial<Pick<Book, 'title' | 'author' | 'total_pages' | 'current_page' | 'rating' | 'target_date' | 'finished' | 'cover'>> & {
  series?: Series | null;
  confirm_pages?: boolean;
};

export function updateBook(db: Db, id: string, patch: BookPatch) {
  transaction(db, () => {
    const book = getBook(db, id);
    const next: Book = { ...book };
    if (patch.title !== undefined) {
      next.title = text(patch.title);
      need(next.title, 'A book needs a title.');
    }
    if (patch.author !== undefined) next.author = text(patch.author);
    if (patch.total_pages !== undefined) {
      need(isInt(patch.total_pages), 'Total pages must be a whole number.');
      next.total_pages = patch.total_pages;
    }
    if (patch.current_page !== undefined) {
      need(isInt(patch.current_page), 'Current page must be a whole number.');
      next.current_page = patch.current_page;
    }
    need(!next.total_pages || next.current_page <= next.total_pages, `Current page can't be past page ${next.total_pages}.`);
    if (patch.rating !== undefined) {
      need(isInt(patch.rating, 0, 5), 'Rating is 0 to 5.');
      next.rating = patch.rating;
    }
    if (patch.target_date !== undefined) {
      need(patch.target_date === '' || isDay(patch.target_date), 'Bad target date.');
      next.target_date = patch.target_date;
    }
    if (patch.finished !== undefined) {
      need(patch.finished === '' || isDay(patch.finished), 'Bad finish date.');
      next.finished = patch.finished;
    }
    if (patch.cover !== undefined) next.cover = cleanCover(patch.cover);
    if (patch.series !== undefined) next.series = cleanSeries(patch.series);
    // Once the length has been stated, it is no longer an estimate.
    if (next.meta?.pages_estimated && (patch.confirm_pages || (patch.total_pages !== undefined && patch.total_pages !== book.total_pages))) {
      next.meta = { ...next.meta };
      delete next.meta.pages_estimated;
    }
    saveBook(db, next);
  });
}

export function moveBook(db: Db, id: string, shelf: Shelf, date = dayOf()) {
  transaction(db, () => {
    const book = getBook(db, id);
    need(SHELVES.includes(shelf), 'Unknown shelf.');
    if (book.shelf === shelf) return;
    book.shelf = shelf;
    book.finished = shelf === 'read' ? (isDay(date) ? date : dayOf()) : '';
    saveBook(db, book);
  });
}

export function deleteBook(db: Db, id: string) {
  transaction(db, () => {
    need(!one(db, 'SELECT 1 AS x FROM sessions WHERE book_id = ? LIMIT 1', [id]), 'This book has reading sessions, so it stays in your records. Delete its sessions first.');
    run(db, 'DELETE FROM books WHERE id = ?', [id]);
  });
}

/**
 * Take a book off your bookshelf for good: the book, its reading sessions (and their laps) and its
 * notes. Unlike deleteBook, it does not refuse a book you have read; the confirmation says what goes
 * with it. A book with the timer running on it stays.
 */
export function removeBook(db: Db, id: string) {
  transaction(db, () => {
    need(!one(db, 'SELECT 1 AS x FROM live_session WHERE book_id = ? LIMIT 1', [id]), 'The timer is running on this book. Stop it first.');
    run(db, 'DELETE FROM sessions WHERE book_id = ?', [id]);
    run(db, 'DELETE FROM books WHERE id = ?', [id]);
  });
}

export type Found = { meta?: BookMeta; cover?: string; total_pages?: number; series?: Series | null; author?: string };

/** Catalogue facts only: history belongs to the reader, never to a lookup. */
const catalogMeta = (m: BookMeta | undefined) => {
  const clean = cleanMeta(m);
  if (clean) delete clean.history;
  return clean;
};

/** Catalogue lookups fill gaps. They never overwrite anything already recorded. */
export function enrichBook(db: Db, id: string, found: Found) {
  transaction(db, () => {
    const book = getBook(db, id);
    const merged = cleanMeta({ ...catalogMeta(found.meta), ...book.meta, checked: found.meta?.checked ?? book.meta?.checked });
    if (found.cover && !book.cover) book.cover = cleanCover(found.cover);
    if (found.total_pages && !book.total_pages && isInt(found.total_pages, 1) && found.total_pages >= book.current_page) {
      book.total_pages = found.total_pages;
      if (merged) merged.pages_estimated = true;
    }
    if (found.author && !book.author) book.author = text(found.author);
    book.series ??= cleanSeries(found.series);
    book.meta = merged;
    saveBook(db, book);
  });
}

/** The reader's own pick of cover, in place of the book's default; null goes back to the default. */
export function chooseCover(db: Db, id: string, cover: string | null) {
  transaction(db, () => {
    const book = getBook(db, id);
    const meta: BookMeta = { ...book.meta };
    if (cover === null) delete meta.cover_chosen;
    else {
      const clean = cleanCover(cover);
      need(clean, "That isn't a cover the app can show.");
      book.cover = clean;
      meta.cover_chosen = true;
    }
    book.meta = Object.keys(meta).length ? meta : undefined;
    saveBook(db, book);
  });
}

/** A chosen edition does replace cover, length and catalogue facts. */
export function setEdition(db: Db, id: string, chosen: Found) {
  transaction(db, () => {
    const book = getBook(db, id);
    let next: BookMeta = catalogMeta(chosen.meta) || {};
    if (next.work && book.meta?.work === next.work) next = { ...book.meta, ...next };
    if (book.meta?.history) next.history = book.meta.history;
    delete next.pages_estimated;
    if (chosen.cover) book.cover = cleanCover(chosen.cover) || book.cover;
    if (chosen.total_pages) {
      need(isInt(chosen.total_pages, 1), 'Total pages must be a whole number.');
      const furthest = Math.max(book.current_page, one<{ m: number | null }>(db, 'SELECT MAX(end_page) AS m FROM sessions WHERE book_id = ?', [id])?.m ?? 0);
      // A shorter edition can't be allowed to strand pages already read.
      if (chosen.total_pages >= furthest) {
        if (book.shelf === 'read' && book.current_page === book.total_pages) book.current_page = chosen.total_pages;
        book.total_pages = chosen.total_pages;
      } else if (book.meta?.pages_estimated) next.pages_estimated = true;
    } else if (book.meta?.pages_estimated) next.pages_estimated = true;
    book.series = cleanSeries(chosen.series) ?? book.series;
    if (Object.keys(next).length) book.meta = next;
    saveBook(db, book);
  });
}

export type NewNote = { id: string; book_id: string; session_id?: string; kind: NoteKind; text: string; page: number | null; at: string; date?: string };

const checkPage = (book: Book, page: number | null) => need(page === null || (isInt(page) && (!book.total_pages || page <= book.total_pages)), 'That page is not in this book.');

export function addNote(db: Db, n: NewNote) {
  transaction(db, () => {
    need(n.id, 'Missing note.');
    if (one(db, 'SELECT 1 AS x FROM notes WHERE id = ?', [n.id])) return;
    const book = getBook(db, n.book_id);
    const body = text(n.text, 4000);
    need(body, 'Write something first.');
    checkPage(book, n.page);
    need(!Number.isNaN(Date.parse(n.at)), 'Bad note time.');
    run(db, 'INSERT INTO notes (id, book_id, session_id, kind, text, page, at, date) VALUES (?,?,?,?,?,?,?,?)', [
      n.id,
      book.id,
      n.session_id ? n.session_id.slice(0, 60) : null,
      n.kind === 'quote' ? 'quote' : 'note',
      body,
      n.page,
      new Date(n.at).toISOString(),
      isDay(n.date) ? n.date : dayOf(n.at),
    ]);
  });
}

export function editNote(db: Db, id: string, patch: { kind: NoteKind; text: string; page: number | null }) {
  transaction(db, () => {
    const note = one<{ book_id: string }>(db, 'SELECT book_id FROM notes WHERE id = ?', [id]);
    need(note, 'That note no longer exists.');
    const body = text(patch.text, 4000);
    need(body, 'Write something first.');
    checkPage(getBook(db, note.book_id), patch.page);
    run(db, 'UPDATE notes SET kind=?, text=?, page=? WHERE id=?', [patch.kind === 'quote' ? 'quote' : 'note', body, patch.page, id]);
  });
}

export const deleteNote = (db: Db, id: string) => run(db, 'DELETE FROM notes WHERE id = ?', [id]);

export function setSetting<K extends keyof Settings>(db: Db, key: K, value: Settings[K]) {
  run(db, 'INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value', [key, JSON.stringify(value)]);
}

/**
 * Save both goals; the books goal is for `year`. The first goal of a new year keeps the old one as
 * `last`, and makes that year the one to compare with unless the reader has picked their own.
 */
export function setGoals(db: Db, books_year: number, pages_day: number, year = Number(dayOf().slice(0, 4))) {
  need(isInt(books_year, 0, BOOKS_GOAL_MAX), `Books a year: a whole number up to ${BOOKS_GOAL_MAX}.`);
  need(isInt(pages_day, 0, PAGES_GOAL_MAX), `Pages a night: a whole number up to ${PAGES_GOAL_MAX}.`);
  transaction(db, () => {
    const before = readSettings(db).goals;
    const past = pastGoal(before, year);
    const last = past ?? before.last;
    setSetting(db, 'goals', { books_year, pages_day, ...(books_year ? { year } : {}), ...(last ? { last } : {}) });
    if (past) compareWith(db, past.year);
  });
}

/** Pages a night is not a yearly goal: changing it alone leaves the books goal, and the year it was for, as they were. */
export function setPagesGoal(db: Db, pages_day: number) {
  need(isInt(pages_day, 0, PAGES_GOAL_MAX), `Pages a night: a whole number up to ${PAGES_GOAL_MAX}.`);
  setSetting(db, 'goals', { ...readSettings(db).goals, pages_day });
}

/** Compare with a year just ended. Figures the reader typed, or a comparison they switched off, are never touched. */
function compareWith(db: Db, year: number) {
  const saved = readSettings(db).benchmark;
  if (saved && (!saved.auto || saved.off)) return;
  const books = one<{ n: number }>(db, "SELECT COUNT(*) AS n FROM books WHERE shelf = 'read' AND finished LIKE ?", [`${year}-%`])!.n;
  if (books) setSetting(db, 'benchmark', { year, books, auto: true });
}

export function setBenchmark(db: Db, year: number, books: number) {
  need(isInt(year, 1950, Number(dayOf().slice(0, 4))), 'Pick a year up to this one.');
  need(isInt(books, 0, 1000), 'Books: a whole number up to 1000.');
  // Saving new figures turns the comparison back on.
  setSetting(db, 'benchmark', { year, books });
}

/** Turn the benchmark comparison off or on without losing its figures. */
export function setBenchmarkOn(db: Db, on: boolean) {
  const row = one<{ value: string }>(db, "SELECT value FROM settings WHERE key = 'benchmark'");
  // Never set: already off, and turning it on needs figures (Settings opens the benchmark sheet).
  if (!row) return;
  const { off: _off, ...kept } = JSON.parse(row.value);
  setSetting(db, 'benchmark', on ? kept : { ...kept, off: true });
}

export function setKeepAwake(db: Db, on: boolean) {
  setSetting(db, 'awake', !!on);
}

export function setLiveActivity(db: Db, on: boolean) {
  setSetting(db, 'live_activity', !!on);
}

export function setFont(db: Db, font: FontName) {
  need(FONT_NAMES.includes(font), 'Pick one of the listed fonts.');
  setSetting(db, 'font', font);
}

export function setClockFace(db: Db, face: ClockFaceName) {
  need(CLOCK_FACES.includes(face), 'Pick one of the listed clock faces.');
  setSetting(db, 'clock_face', face);
}

/** The reader looked at a flagged session and it is right. Ids of deleted sessions are dropped. */
export function keepSession(db: Db, id: string) {
  const exists = (x: string) => !!one(db, 'SELECT 1 AS x FROM sessions WHERE id = ?', [x]);
  need(exists(id), 'That session is gone.');
  const kept = (readSettings(db).outliers_ok ?? []).filter((k) => k !== id && exists(k));
  setSetting(db, 'outliers_ok', [...kept, id]);
}

/**
 * The reader looked at two overlapping sessions and both are real (a reread, say). Remember
 * it so they are not flagged again. Pairs whose sessions are gone are dropped as it saves.
 */
export function keepOverlap(db: Db, a: string, b: string) {
  need(a !== b, 'Pick two different sessions.');
  const exists = (id: string) => !!one(db, 'SELECT 1 AS x FROM sessions WHERE id = ?', [id]);
  need(exists(a) && exists(b), 'One of those sessions is gone.');
  const key = [a, b].sort().join('|');
  const kept = (readSettings(db).overlaps_ok ?? []).filter((k) => k !== key && k.split('|').every(exists));
  setSetting(db, 'overlaps_ok', [...kept, key]);
}

export function setLapPages(db: Db, n: number) {
  need(isInt(n, LAP_MIN, LAP_MAX), `Pages per lap: a whole number from ${LAP_MIN} to ${LAP_MAX}.`);
  setSetting(db, 'lap_pages', n);
}

/** How laps are measured, remembered for the next timer. Writes only what changed, so page laps leave no trace. */
export function setLapChoice(db: Db, unit: LapUnit, percent: number | null) {
  need(percent === null || LAP_PERCENTS.includes(percent), `Percent per lap: ${LAP_PERCENTS.join(', ')}.`);
  const now = readSettings(db);
  if (unit !== (now.lap_unit ?? 'page')) setSetting(db, 'lap_unit', unit);
  if (unit === 'percent' && percent !== null && percent !== now.lap_percent) setSetting(db, 'lap_percent', percent);
}

export function hideRec(db: Db, work: string) {
  need(olKey(work, 'W'), 'Unknown book.');
  run(db, 'INSERT OR IGNORE INTO hidden (work) VALUES (?)', [work]);
}

export const unhideAll = (db: Db) => run(db, 'DELETE FROM hidden');
