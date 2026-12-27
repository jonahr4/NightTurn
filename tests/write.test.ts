// Every change to the library in lib/db/write.ts (edition and catalogue changes: edition.test.ts).
import { describe, expect, test } from '@jest/globals';
import { one } from '../lib/db/driver';
import { importLibrary } from '../lib/db/import';
import { readLibrary } from '../lib/db/read';
import * as W from '../lib/db/write';
import { dayOf } from '../lib/dates';
import { memoryDb, seed } from './sqlite';

type Db = ReturnType<typeof memoryDb>;
const loaded = () => {
  const db = memoryDb();
  importLibrary(db, seed());
  return db;
};
const book = (db: Db, id = 'b1') => readLibrary(db).books.find((b) => b.id === id)!;
const sessions = (db: Db) => readLibrary(db).sessions;
const at = (day: number) => `2026-12-${String(day).padStart(2, '0')}T03:00:00Z`;
const log = (db: Db, over: Partial<W.NewSession> = {}) => W.logSession(db, { id: 'x1', book_id: 'b1', at: at(7), start_page: 286, end_page: 306, seconds: 1200, ...over });
const nothingChanged = (db: Db, f: () => unknown) => {
  const before = readLibrary(db);
  expect(f).toThrow();
  expect(readLibrary(db)).toEqual(before);
};

describe('getBook', () => {
  test('returns the book', () => {
    expect(W.getBook(loaded(), 'b1').title).toBe('Red Rising');
  });
  test('a missing book is an error that says so', () => {
    expect(() => W.getBook(loaded(), 'nope')).toThrow('That book no longer exists.');
  });
  test('series and meta come back as objects', () => {
    const b = W.getBook(loaded(), 'b3');
    expect(b.series).toEqual({ name: 'Red Rising', position: 2 });
    expect(b.meta?.work).toMatch(/^OL\d+W$/);
  });
});

describe('insertBook and insertSplits', () => {
  test('insertBook writes the row as given', () => {
    const db = memoryDb();
    W.insertBook(db, { id: 'z', title: 'Z', author: 'A', total_pages: 10, current_page: 0, shelf: 'want', rating: 0, cover: '', target_date: '', added: '2026-12-01', finished: '' });
    expect(book(db, 'z')).toMatchObject({ title: 'Z', total_pages: 10 });
  });
  test('insertBook refuses a duplicate id', () => {
    const db = loaded();
    expect(() => W.insertBook(db, { ...book(db), title: 'Again' })).toThrow();
  });
  test('insertSplits numbers laps in order', () => {
    const db = loaded();
    log(db, { splits: null });
    W.insertSplits(db, 'x1', [{ pages: 10, seconds: 600 }, { pages: 10, seconds: 600 }]);
    expect(db.getAllSync<{ idx: number }>("SELECT idx FROM laps WHERE session_id = 'x1' ORDER BY idx", []).map((r) => r.idx)).toEqual([0, 1]);
  });
});

describe('logSession', () => {
  test('logs, derives pages and pace, and moves the bookmark', () => {
    const db = loaded();
    log(db);
    expect(sessions(db).at(-1)).toMatchObject({ id: 'x1', pages: 20, seconds: 1200, pace: 60 });
    expect(book(db).current_page).toBe(306);
  });
  test('the same id twice logs once', () => {
    const db = loaded();
    log(db);
    log(db, { end_page: 320 });
    expect(sessions(db).filter((s) => s.id === 'x1')).toHaveLength(1);
  });
  test('reaching the last page finishes the book on that day', () => {
    const db = loaded();
    log(db, { start_page: 286, end_page: 380, seconds: 6000 });
    expect(book(db)).toMatchObject({ shelf: 'read', finished: '2026-12-06' });
  });
  test('a first session moves a want-to-read book to Reading', () => {
    const db = loaded();
    log(db, { book_id: 'b2', start_page: 0, end_page: 10 });
    expect(book(db, 'b2').shelf).toBe('current');
  });
  test('a back-dated session never drags the bookmark backwards', () => {
    const db = loaded();
    log(db, { at: '2026-10-01T03:00:00Z', start_page: 100, end_page: 110 });
    expect(book(db).current_page).toBe(286);
  });
  test('bad pages, bad time or a bad date change nothing', () => {
    const db = loaded();
    nothingChanged(db, () => log(db, { end_page: 286 }));
    nothingChanged(db, () => log(db, { end_page: 400 }));
    nothingChanged(db, () => log(db, { seconds: 0 }));
    nothingChanged(db, () => log(db, { at: 'yesterday' }));
    nothingChanged(db, () => log(db, { book_id: 'nope' }));
  });
  test('laps that disagree with the session are not stored', () => {
    const db = loaded();
    log(db, { splits: [{ pages: 5, seconds: 100 }] });
    expect(sessions(db).at(-1)!.splits).toBeUndefined();
  });
});

describe('editSession', () => {
  test('changes pages and time, and drops laps that no longer fit', () => {
    const db = loaded();
    log(db, { splits: [{ pages: 10, seconds: 600 }, { pages: 10, seconds: 600 }] });
    W.editSession(db, 'x1', { start_page: 286, end_page: 300, seconds: 900 });
    expect(sessions(db).at(-1)).toMatchObject({ pages: 14, seconds: 900 });
    expect(sessions(db).at(-1)!.splits).toBeUndefined();
    expect(book(db).current_page).toBe(300);
  });
  test('unchanged pages and time keep the laps', () => {
    const db = loaded();
    log(db, { splits: [{ pages: 10, seconds: 600 }, { pages: 10, seconds: 600 }] });
    W.editSession(db, 'x1', { start_page: 286, end_page: 306, seconds: 1200 });
    expect(sessions(db).at(-1)!.splits).toHaveLength(2);
  });
  test('editing an older session leaves the bookmark alone', () => {
    const db = loaded();
    const first = sessions(db)[0];
    W.editSession(db, first.id, { start_page: 208, end_page: 212, seconds: 300 });
    expect(book(db).current_page).toBe(286);
  });
  test('editing the last page back below the end reopens a finished book', () => {
    const db = loaded();
    log(db, { start_page: 286, end_page: 380, seconds: 6000 });
    W.editSession(db, 'x1', { start_page: 286, end_page: 370, seconds: 6000 });
    expect(book(db)).toMatchObject({ shelf: 'current', finished: '', current_page: 370 });
  });
  test('a missing session or bad values change nothing', () => {
    const db = loaded();
    expect(() => W.editSession(db, 'nope', { start_page: 0, end_page: 1, seconds: 1 })).toThrow('That session no longer exists.');
    log(db);
    nothingChanged(db, () => W.editSession(db, 'x1', { start_page: 306, end_page: 300, seconds: 10 }));
    nothingChanged(db, () => W.editSession(db, 'x1', { start_page: 286, end_page: 306, seconds: 90000 }));
  });
});

describe('deleteSession', () => {
  test('removes it and rolls the bookmark back', () => {
    const db = loaded();
    log(db);
    W.deleteSession(db, 'x1');
    expect(sessions(db).map((s) => s.id)).not.toContain('x1');
    expect(book(db).current_page).toBe(286);
  });
  test('its notes stay, unlinked', () => {
    const db = loaded();
    log(db);
    W.addNote(db, { id: 'n1', book_id: 'b1', session_id: 'x1', kind: 'note', text: 'Mid-session.', page: 290, at: at(7) });
    W.deleteSession(db, 'x1');
    expect(readLibrary(db).notes[0].session_id).toBeUndefined();
  });
  test('a missing session is a no-op', () => {
    const db = loaded();
    const before = readLibrary(db);
    W.deleteSession(db, 'nope');
    expect(readLibrary(db)).toEqual(before);
  });
  test('deleting an older session leaves the bookmark where a later one put it', () => {
    const db = loaded();
    W.deleteSession(db, sessions(db)[0].id);
    expect(book(db).current_page).toBe(286);
  });
  test('deleting the session that finished a book reopens it', () => {
    const db = loaded();
    log(db, { start_page: 286, end_page: 380, seconds: 6000 });
    W.deleteSession(db, 'x1');
    expect(book(db)).toMatchObject({ shelf: 'current', current_page: 286 });
  });
});

describe('addBook', () => {
  test('adds to Want to Read by default, added today', () => {
    const db = memoryDb();
    W.addBook(db, { id: 'n', title: ' Golden Son ', author: 'Pierce Brown', total_pages: 464 });
    expect(book(db, 'n')).toMatchObject({ title: 'Golden Son', shelf: 'want', current_page: 0, rating: 0 });
    expect(book(db, 'n').added).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });
  test('a book added as read is at its last page, with its finish date', () => {
    const db = memoryDb();
    W.addBook(db, { id: 'n', title: 'Dune', total_pages: 688, shelf: 'read', finished: '2020-03-04' });
    expect(book(db, 'n')).toMatchObject({ current_page: 688, finished: '2020-03-04' });
  });
  test('a finish date on an unread book is ignored', () => {
    const db = memoryDb();
    W.addBook(db, { id: 'n', title: 'Dune', finished: '2020-03-04' });
    expect(book(db, 'n').finished).toBe('');
  });
  test('the same id twice adds once', () => {
    const db = memoryDb();
    W.addBook(db, { id: 'n', title: 'One' });
    W.addBook(db, { id: 'n', title: 'Two' });
    expect(readLibrary(db).books.map((b) => b.title)).toEqual(['One']);
  });
  test('no title, fractional pages, or an out-of-range rating', () => {
    const db = memoryDb();
    expect(() => W.addBook(db, { id: 'n', title: '   ' })).toThrow('A book needs a title.');
    expect(() => W.addBook(db, { id: 'n', title: 'X', total_pages: 1.5 })).toThrow(/whole number/);
    W.addBook(db, { id: 'r', title: 'X', rating: 9 });
    expect(book(db, 'r').rating).toBe(0);
  });
  test('adding a dismissed pick back un-hides it', () => {
    const db = memoryDb();
    W.hideRec(db, 'OL5W');
    W.addBook(db, { id: 'n', title: 'X', meta: { work: 'OL5W' } });
    expect(readLibrary(db).hidden).toEqual([]);
  });
});

describe('updateBook', () => {
  test('changes the given fields only', () => {
    const db = loaded();
    W.updateBook(db, 'b1', { rating: 5, target_date: '2026-12-13' });
    expect(book(db)).toMatchObject({ rating: 5, target_date: '2026-12-13', title: 'Red Rising', current_page: 286 });
  });
  test('stating the length clears "estimated"', () => {
    const db = loaded();
    expect(book(db, 'b2').meta?.pages_estimated).toBe(true);
    W.updateBook(db, 'b2', { total_pages: 384, confirm_pages: true });
    expect(book(db, 'b2').meta?.pages_estimated).toBeUndefined();
  });
  test('the bookmark cannot pass the last page', () => {
    const db = loaded();
    nothingChanged(db, () => W.updateBook(db, 'b1', { current_page: 381 }));
    nothingChanged(db, () => W.updateBook(db, 'b1', { total_pages: 200 }));
  });
  test('bad title, rating or dates change nothing', () => {
    const db = loaded();
    nothingChanged(db, () => W.updateBook(db, 'b1', { title: ' ' }));
    nothingChanged(db, () => W.updateBook(db, 'b1', { rating: 6 }));
    nothingChanged(db, () => W.updateBook(db, 'b1', { target_date: '12/13/2026' }));
    nothingChanged(db, () => W.updateBook(db, 'b1', { finished: '2026-02-30' }));
  });
  test('a series can be set and cleared', () => {
    const db = loaded();
    W.updateBook(db, 'b2', { series: { name: 'Jobs', position: 1 } });
    expect(book(db, 'b2').series).toEqual({ name: 'Jobs', position: 1 });
    W.updateBook(db, 'b2', { series: null });
    expect(book(db, 'b2').series).toBeUndefined();
  });
});

describe('moveBook', () => {
  test('moving to Read sets the finish date', () => {
    const db = loaded();
    W.moveBook(db, 'b2', 'read', '2026-12-08');
    expect(book(db, 'b2')).toMatchObject({ shelf: 'read', finished: '2026-12-08' });
  });
  test('moving off Read clears it', () => {
    const db = loaded();
    W.moveBook(db, 'b2', 'read', '2026-12-08');
    W.moveBook(db, 'b2', 'want');
    expect(book(db, 'b2').finished).toBe('');
  });
  test('the same shelf is a no-op; an unknown shelf is refused', () => {
    const db = loaded();
    W.moveBook(db, 'b1', 'current', '2026-12-08');
    expect(book(db).finished).toBe('');
    expect(() => W.moveBook(db, 'b1', 'attic' as never)).toThrow('Unknown shelf.');
  });
  test('a bad date falls back to today', () => {
    const db = loaded();
    W.moveBook(db, 'b2', 'read', 'soon');
    expect(book(db, 'b2').finished).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });
});

describe('deleteBook', () => {
  test('a book never read can be deleted, notes and all', () => {
    const db = loaded();
    W.addNote(db, { id: 'n1', book_id: 'b2', kind: 'note', text: 'Later.', page: null, at: at(7) });
    W.deleteBook(db, 'b2');
    expect(readLibrary(db).books.map((b) => b.id)).toEqual(['b1', 'b3']);
    expect(readLibrary(db).notes).toEqual([]);
  });
  test('a book with sessions stays in the record', () => {
    const db = loaded();
    nothingChanged(db, () => W.deleteBook(db, 'b1'));
  });
  test('a missing book is a no-op', () => {
    const db = loaded();
    W.deleteBook(db, 'nope');
    expect(readLibrary(db).books).toHaveLength(3);
  });
});

describe('removeBook', () => {
  test('takes a read book off the shelf with its sessions, laps and notes', () => {
    const db = loaded();
    log(db, { splits: [{ pages: 10, seconds: 600 }, { pages: 10, seconds: 600 }] });
    W.addNote(db, { id: 'n1', book_id: 'b1', kind: 'quote', text: 'Break the chains.', page: 12, at: at(7) });
    W.removeBook(db, 'b1');
    const lib = readLibrary(db);
    expect(lib.books.map((b) => b.id)).toEqual(['b2', 'b3']);
    expect(lib.sessions.filter((s) => s.book_id === 'b1')).toEqual([]);
    expect(lib.notes).toEqual([]);
    expect(one(db, 'SELECT COUNT(*) AS n FROM laps')).toEqual({ n: 0 });
  });
  test('a book never read goes the same way deleteBook would take it', () => {
    const db = loaded();
    W.removeBook(db, 'b2');
    expect(readLibrary(db).books.map((b) => b.id)).toEqual(['b1', 'b3']);
  });
  test('the book with the timer running on it stays', () => {
    const db = loaded();
    db.runSync("INSERT INTO live_session (id, session_id, book_id, start_page, lap_pages, started_at, running_since, accum_ms, splits, par, saved_at) VALUES (1, 'live', 'b1', 286, 0, 0, 0, 0, '[]', NULL, 0)", []);
    nothingChanged(db, () => W.removeBook(db, 'b1'));
  });
  test('a missing book is a no-op', () => {
    const db = loaded();
    W.removeBook(db, 'nope');
    expect(readLibrary(db).books).toHaveLength(3);
  });
});

describe('notes', () => {
  const note = (over: Partial<W.NewNote> = {}): W.NewNote => ({ id: 'n1', book_id: 'b1', kind: 'quote', text: ' Break the chains. ', page: 12, at: at(6), ...over });
  test('addNote stores it trimmed, dated by its time', () => {
    const db = loaded();
    W.addNote(db, note());
    expect(readLibrary(db).notes[0]).toMatchObject({ text: 'Break the chains.', kind: 'quote', date: '2026-12-05' });
  });
  test('addNote: the same id twice adds once; unknown kinds become notes', () => {
    const db = loaded();
    W.addNote(db, note());
    W.addNote(db, note({ text: 'Different' }));
    W.addNote(db, note({ id: 'n2', kind: 'scribble' as never }));
    expect(readLibrary(db).notes.map((n) => n.kind)).toEqual(['quote', 'note']);
  });
  test('addNote refuses empty text, a page past the end, or a bad time', () => {
    const db = loaded();
    nothingChanged(db, () => W.addNote(db, note({ text: '  ' })));
    nothingChanged(db, () => W.addNote(db, note({ page: 381 })));
    nothingChanged(db, () => W.addNote(db, note({ at: 'now' })));
    nothingChanged(db, () => W.addNote(db, note({ book_id: 'nope' })));
  });
  test('editNote changes kind, text and page', () => {
    const db = loaded();
    W.addNote(db, note());
    W.editNote(db, 'n1', { kind: 'note', text: 'Edited', page: null });
    expect(readLibrary(db).notes[0]).toMatchObject({ kind: 'note', text: 'Edited', page: null });
  });
  test('editNote on a missing note, or to empty text, changes nothing', () => {
    const db = loaded();
    W.addNote(db, note());
    expect(() => W.editNote(db, 'nope', { kind: 'note', text: 'x', page: null })).toThrow('That note no longer exists.');
    nothingChanged(db, () => W.editNote(db, 'n1', { kind: 'note', text: '', page: null }));
  });
  test('deleteNote removes it, and a missing one is a no-op', () => {
    const db = loaded();
    W.addNote(db, note());
    W.deleteNote(db, 'n1');
    W.deleteNote(db, 'n1');
    expect(readLibrary(db).notes).toEqual([]);
  });
});

describe('settings', () => {
  test('setSetting stores and replaces', () => {
    const db = memoryDb();
    W.setSetting(db, 'theme', 'paper');
    W.setSetting(db, 'theme', 'ember');
    expect(readLibrary(db).settings.theme).toBe('ember');
  });
  test('setGoals within bounds', () => {
    const db = memoryDb();
    W.setGoals(db, 50, 30);
    expect(readLibrary(db).settings.goals).toEqual({ books_year: 50, pages_day: 30, year: Number(dayOf().slice(0, 4)) });
    expect(() => W.setGoals(db, -1, 0)).toThrow(/Books a year/);
    expect(() => W.setGoals(db, 0, 2001)).toThrow(/Pages a night/);
  });
  test('setBenchmark: a past year and a count', () => {
    const db = memoryDb();
    W.setBenchmark(db, 2020, 50);
    expect(readLibrary(db).settings.benchmark).toEqual({ year: 2020, books: 50 });
  });
  test('setBenchmark refuses a future year, the distant past, or a bad count', () => {
    const db = memoryDb();
    expect(() => W.setBenchmark(db, new Date().getFullYear() + 1, 50)).toThrow(/up to this one/);
    expect(() => W.setBenchmark(db, 1900, 50)).toThrow();
    expect(() => W.setBenchmark(db, 2020, 1.5)).toThrow(/whole number/);
  });
  test('setLapPages', () => {
    const db = memoryDb();
    W.setLapPages(db, 20);
    expect(readLibrary(db).settings.lap_pages).toBe(20);
    expect(() => W.setLapPages(db, 0)).toThrow();
  });
});

describe('hidden picks', () => {
  test('hideRec hides a work, once', () => {
    const db = memoryDb();
    W.hideRec(db, 'OL5W');
    W.hideRec(db, 'OL5W');
    expect(readLibrary(db).hidden).toEqual(['OL5W']);
  });
  test('hideRec refuses something that is not a work id', () => {
    expect(() => W.hideRec(memoryDb(), 'OL5M')).toThrow('Unknown book.');
  });
  test('unhideAll clears them, and is safe with none', () => {
    const db = memoryDb();
    W.unhideAll(db);
    W.hideRec(db, 'OL5W');
    W.unhideAll(db);
    expect(readLibrary(db).hidden).toEqual([]);
    expect(one(db, 'SELECT 1 AS x FROM hidden')).toBeUndefined();
  });
});
