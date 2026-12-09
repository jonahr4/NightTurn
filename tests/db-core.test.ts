// The database layer underneath: driver helpers, migrations, reads, and the live timer row.
import { describe, expect, test } from '@jest/globals';
import { one, run, transaction } from '../lib/db/driver';
import { importLibrary } from '../lib/db/import';
import { discardLive, finishLive, readLive, saveLive } from '../lib/db/live';
import { migrate, MIGRATIONS } from '../lib/db/migrations';
import { readLibrary, readSettings, toBook } from '../lib/db/read';
import * as W from '../lib/db/write';
import * as T from '../lib/timer';
import { memoryDb, rawDb, seed } from './sqlite';

const loaded = () => {
  const db = memoryDb();
  importLibrary(db, seed());
  return db;
};
const START = Date.parse('2026-12-07T03:00:00Z');
const live = (over: Partial<T.Live> = {}): T.Live => ({ ...T.startLive({ sessionId: 'live', bookId: 'b1', startPage: 286, lapPages: 10, par: 70 }, START), ...over });

describe('one and run', () => {
  test('one returns the first row, or undefined', () => {
    const db = loaded();
    expect(one<{ title: string }>(db, 'SELECT title FROM books WHERE id = ?', ['b1'])!.title).toBe('Red Rising');
    expect(one(db, 'SELECT 1 FROM books WHERE id = ?', ['nope'])).toBeUndefined();
  });
  test('run executes with parameters', () => {
    const db = loaded();
    run(db, 'UPDATE books SET rating = ? WHERE id = ?', [4, 'b2']);
    expect(one<{ rating: number }>(db, "SELECT rating FROM books WHERE id = 'b2'")!.rating).toBe(4);
  });
  test('parameters are never spliced into the SQL', () => {
    const db = loaded();
    expect(one(db, 'SELECT 1 AS x FROM books WHERE id = ?', ["b1' OR '1'='1"])).toBeUndefined();
  });
});

describe('transaction', () => {
  test('commits all of it', () => {
    const db = loaded();
    transaction(db, () => {
      W.setGoals(db, 1, 1);
      W.setLapPages(db, 5);
    });
    expect(readSettings(db)).toMatchObject({ lap_pages: 5, goals: { books_year: 1, pages_day: 1 } });
  });
  test('rolls back all of it on an error', () => {
    const db = loaded();
    expect(() =>
      transaction(db, () => {
        W.setGoals(db, 1, 1);
        throw new Error('boom');
      }),
    ).toThrow('boom');
    expect(readSettings(db).goals).toEqual({ books_year: 0, pages_day: 0 });
  });
  test('a nested transaction joins the outer one', () => {
    const db = loaded();
    expect(() =>
      transaction(db, () => {
        transaction(db, () => W.setLapPages(db, 20));
        throw new Error('outer fails');
      }),
    ).toThrow();
    expect(readSettings(db).lap_pages).toBe(10);
  });
  test('returns the task result, and the database is usable afterwards', () => {
    const db = loaded();
    expect(transaction(db, () => 42)).toBe(42);
    expect(() => transaction(db, () => { throw new Error('x'); })).toThrow();
    expect(transaction(db, () => 'again')).toBe('again');
  });
});

describe('migrate', () => {
  test('brings an empty database to the latest version', () => {
    const db = rawDb();
    migrate(db);
    expect(one<{ user_version: number }>(db, 'PRAGMA user_version')!.user_version).toBe(MIGRATIONS.length);
  });
  test('an upgrade keeps every row', () => {
    const db = rawDb();
    migrate(db, MIGRATIONS.slice(0, 1));
    importLibrary(db, seed());
    const before = readLibrary(db);
    migrate(db);
    expect(readLibrary(db)).toEqual(before);
  });
  test('refuses a library from a newer app', () => {
    const db = memoryDb();
    run(db, `PRAGMA user_version = ${MIGRATIONS.length + 1}`);
    expect(() => migrate(db)).toThrow(/newer version/);
  });
  test('turns foreign keys on', () => {
    const db = loaded();
    expect(() => run(db, "INSERT INTO sessions (id, book_id, date, at, pages) VALUES ('s', 'ghost', '2026-12-01', 'x', 1)")).toThrow();
  });
});

describe('toBook and readSettings', () => {
  const row = { id: 'x', title: 'X', author: '', total_pages: 0, current_page: 0, shelf: 'want' as const, rating: 0, cover: '', target_date: '', added: '', finished: '' };
  test('toBook rebuilds series and meta', () => {
    expect(toBook({ ...row, series_name: 'S', series_position: 2, meta: '{"work":"OL1W"}' })).toMatchObject({ series: { name: 'S', position: 2 }, meta: { work: 'OL1W' } });
  });
  test('toBook leaves out absent series and meta', () => {
    const b = toBook({ ...row, series_name: null, series_position: null, meta: null });
    expect('series' in b).toBe(false);
    expect('meta' in b).toBe(false);
  });
  test('toBook survives unreadable meta', () => {
    expect(toBook({ ...row, series_name: null, series_position: null, meta: '{broken' }).meta).toBeUndefined();
  });
  test('readSettings survives an unreadable value', () => {
    const db = memoryDb();
    run(db, "INSERT INTO settings (key, value) VALUES ('lap_pages', 'not json')");
    expect(readSettings(db).lap_pages).toBe(10);
  });
});

describe('readLibrary', () => {
  test("the seed's real totals", () => {
    const lib = readLibrary(loaded());
    expect(lib.books.map((b) => b.title)).toEqual(['Red Rising', 'Small Fry', 'Golden Son']);
    expect(lib.sessions.reduce((n, s) => n + s.pages, 0)).toBe(75);
  });
  test('sessions oldest first, with pace and laps', () => {
    const db = loaded();
    W.logSession(db, { id: 'x', book_id: 'b1', at: '2026-12-07T03:00:00Z', start_page: 286, end_page: 306, seconds: 1200, splits: [{ pages: 10, seconds: 600 }, { pages: 10, seconds: 600 }] });
    const s = readLibrary(db).sessions;
    expect(s.map((x) => x.at)).toEqual([...s.map((x) => x.at)].sort());
    expect(s.at(-1)).toMatchObject({ pace: 60, splits: [{ pages: 10, seconds: 600 }, { pages: 10, seconds: 600 }] });
  });
  test('an untimed session has no pace', () => {
    const db = loaded();
    W.logSession(db, { id: 'h', book_id: 'b1', at: '2026-12-07T03:00:00Z', start_page: 286, end_page: 290, seconds: null });
    expect(readLibrary(db).sessions.at(-1)!.pace).toBeNull();
  });
  test('an empty library', () => {
    expect(readLibrary(memoryDb())).toMatchObject({ books: [], sessions: [], notes: [], hidden: [] });
  });
});

describe('the live timer row', () => {
  test('saved and read back the same', () => {
    const db = loaded();
    const l = live({ splits: [{ pages: 10, ms: 600_000 }] });
    saveLive(db, l);
    expect(readLive(db)).toEqual(l);
  });
  test('there is only ever one', () => {
    const db = loaded();
    saveLive(db, live());
    saveLive(db, live({ sessionId: 'second' }));
    expect(db.getAllSync('SELECT * FROM live_session', [])).toHaveLength(1);
    expect(readLive(db)!.sessionId).toBe('second');
  });
  test('unreadable laps keep the clock', () => {
    const db = loaded();
    saveLive(db, live({ accumMs: 5000 }));
    run(db, "UPDATE live_session SET splits = '{bad'");
    expect(readLive(db)).toMatchObject({ accumMs: 5000, splits: [] });
  });
  test('finishLive logs the session and clears the row', () => {
    const db = loaded();
    saveLive(db, live({ splits: [{ pages: 10, ms: 600_000 }] }));
    expect(finishLive(db, 296, null, START + 600_000)).toBe('live');
    expect(readLive(db)).toBeNull();
    expect(readLibrary(db).sessions.at(-1)).toMatchObject({ id: 'live', pages: 10, seconds: 600 });
  });
  test('finishLive with no timer, or a bad stopping page, changes nothing', () => {
    const db = loaded();
    expect(() => finishLive(db, 296, null, START)).toThrow('There is no timer running.');
    saveLive(db, live());
    expect(() => finishLive(db, 280, null, START + 1000)).toThrow();
    expect(readLive(db)).not.toBeNull();
  });
  test('a typed-in time replaces the clock and drops the laps', () => {
    const db = loaded();
    saveLive(db, live({ splits: [{ pages: 10, ms: 600_000 }] }));
    finishLive(db, 296, 900, START + 600_000);
    expect(readLibrary(db).sessions.at(-1)).toMatchObject({ seconds: 900 });
    expect(readLibrary(db).sessions.at(-1)!.splits).toBeUndefined();
  });
  test('discardLive clears it and unlinks notes taken during it', () => {
    const db = loaded();
    saveLive(db, live());
    W.addNote(db, { id: 'n', book_id: 'b1', session_id: 'live', kind: 'note', text: 'During.', page: 290, at: '2026-12-07T03:05:00Z' });
    discardLive(db);
    discardLive(db);
    expect(readLive(db)).toBeNull();
    expect(readLibrary(db).notes[0].session_id).toBeUndefined();
  });
});
