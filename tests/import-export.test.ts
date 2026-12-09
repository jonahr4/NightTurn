// Getting data in and out: library JSON, Goodreads CSV, and the CSV and Markdown exports.
import { describe, expect, test } from '@jest/globals';
import { bookKey, goodreadsBooks, libraryCSV, notesMarkdown, parseCSV, sessionsCSV, splitSeries } from '../lib/csv';
import { exportLibrary, importGoodreads, importLibrary } from '../lib/db/import';
import { readLibrary } from '../lib/db/read';
import * as W from '../lib/db/write';
import { memoryDb, seed } from './sqlite';

type Db = ReturnType<typeof memoryDb>;
const loaded = () => {
  const db = memoryDb();
  importLibrary(db, seed());
  return db;
};
const file = (over: Record<string, unknown> = {}) => ({ books: [], laps: [], ...over });

describe('importLibrary', () => {
  test('brings in books, sessions, notes, hidden picks and settings', () => {
    const db = memoryDb();
    const r = importLibrary(db, { ...seed(), notes: [{ id: 'n1', book_id: 'b1', kind: 'quote', text: 'Live for more.', page: 12, at: '2026-12-06T02:00:00Z' }], hidden: ['OL5W'] });
    expect(r).toEqual({ books: 3, sessions: 4, notes: 1, skipped: 0 });
    expect(readLibrary(db).hidden).toEqual(['OL5W']);
  });

  test('a book matched by title and author is not added twice, and keeps its own id', () => {
    const db = loaded();
    const twin = { ...seed().books[0], id: 'elsewhere', title: 'Red Rising (Red Rising, #1)' };
    expect(importLibrary(db, file({ books: [twin] })).books).toBe(0);
    expect(readLibrary(db).books).toHaveLength(3);
  });

  test("a session for a book matched under another id lands on this device's book", () => {
    const db = loaded();
    const twin = { ...seed().books[0], id: 'elsewhere' };
    importLibrary(db, file({ books: [twin], laps: [{ id: 'late', book_id: 'elsewhere', pages: 4, start_page: 286, end_page: 290, seconds: 300, at: '2026-12-07T03:00:00Z' }] }));
    expect(readLibrary(db).sessions.find((s) => s.id === 'late')!.book_id).toBe('b1');
  });

  test('broken entries are skipped and counted, the rest imported', () => {
    const db = memoryDb();
    const r = importLibrary(
      db,
      file({
        books: [{ id: 'ok', title: 'Fine' }, { id: '', title: 'No id' }, { id: 'nt', title: '' }],
        laps: [{ id: 'l1', book_id: 'ok', pages: 0, at: '2026-12-01T00:00:00Z' }, { id: 'l2', book_id: 'ghost', pages: 5, at: '2026-12-01T00:00:00Z' }],
        notes: [{ id: 'n', book_id: 'ok', text: '', at: '2026-12-01T00:00:00Z' }],
      }),
    );
    expect(r).toEqual({ books: 1, sessions: 0, notes: 0, skipped: 5 });
  });

  test('values out of range are made safe', () => {
    const db = memoryDb();
    importLibrary(db, file({ books: [{ id: 'x', title: 'X', total_pages: 100, current_page: 500, shelf: 'attic', rating: 9, cover: 'https://x/y.jpg', added: 'today' }] }));
    expect(readLibrary(db).books[0]).toMatchObject({ current_page: 100, shelf: 'want', rating: 0, cover: '' });
  });

  test('settings from a file never replace ones chosen here', () => {
    const db = memoryDb();
    W.setLapPages(db, 20);
    importLibrary(db, file({ settings: { lap_pages: 5, theme: 'paper', benchmark: { year: 2020, books: 50 } } }));
    const s = readLibrary(db).settings;
    expect(s).toMatchObject({ lap_pages: 20, theme: 'paper', benchmark: { year: 2020, books: 50 } });
  });

  test("refuses a file that isn't a library, changing nothing", () => {
    const db = loaded();
    const before = readLibrary(db);
    for (const bad of [null, {}, { books: 'x', laps: [] }, { books: [] }]) expect(() => importLibrary(db, bad)).toThrow(/isn't a Marginalia library/);
    expect(readLibrary(db)).toEqual(before);
  });

  test('an embedded custom cover is saved through the given function', () => {
    const db = memoryDb();
    const saved: string[] = [];
    importLibrary(db, file({ books: [{ id: 'x', title: 'X', cover: 'file:c1.jpg', cover_data: 'AAAA' }] }), (name) => (saved.push(name), `file:${name}`));
    expect(saved).toEqual(['c1.jpg']);
  });
});

describe('exportLibrary', () => {
  test("has the web app's shape", () => {
    const out = exportLibrary(readLibrary(loaded()));
    expect(out).toMatchObject({ app: 'marginalia', version: 3 });
    expect(Object.keys(out)).toEqual(['app', 'version', 'exported_at', 'settings', 'books', 'laps', 'notes', 'hidden']);
    expect(out.laps).toHaveLength(4);
  });

  test('round trip: export then import into an empty app gives the same library', () => {
    const lib = readLibrary(loaded());
    const db = memoryDb();
    importLibrary(db, JSON.parse(JSON.stringify(exportLibrary(lib))));
    expect(readLibrary(db)).toEqual(lib);
  });

  test('custom covers are embedded; missing files are left out', () => {
    const db = memoryDb();
    W.addBook(db, { id: 'a', title: 'A', cover: 'file:c1.jpg' });
    W.addBook(db, { id: 'b', title: 'B', cover: 'file:gone.jpg' });
    const out = exportLibrary(readLibrary(db), (name) => (name === 'c1.jpg' ? 'AAAA' : null));
    expect(out.books.map((b: any) => b.cover_data)).toEqual(['AAAA', undefined]);
  });

  test('an empty library exports cleanly', () => {
    expect(exportLibrary(readLibrary(memoryDb()))).toMatchObject({ books: [], laps: [], notes: [], hidden: [] });
  });
});

const GR_HEAD = 'Title,Author,ISBN,ISBN13,My Rating,Number of Pages,Date Read,Date Added,Exclusive Shelf,My Review,Original Publication Year,Publisher';

describe('importGoodreads and goodreadsBooks', () => {
  test('reads shelf, rating, pages, dates and ISBN', () => {
    const books = goodreadsBooks(`${GR_HEAD}\n"Dune (Dune, #1)",Frank Herbert,="0441013597",="9780441013593",5,688,2020/03/04,2020/01/01,read,,1965,Ace`, []);
    expect(books[0]).toMatchObject({ title: 'Dune', author: 'Frank Herbert', rating: 5, total_pages: 688, shelf: 'read', finished: '2020-03-04', added: '2020-01-01', meta: { isbn: '9780441013593', year: 1965, publisher: 'Ace' } });
  });

  test('books already on a shelf, by title or ISBN, are skipped', () => {
    const csv = `${GR_HEAD}\nRed Rising,Pierce Brown,,,4,382,,2020/01/01,read,,,\nOther Title,X,,9780441013593,4,1,,,read,,,`;
    expect(goodreadsBooks(csv, [{ title: 'Red Rising', author: 'Pierce Brown' }, { title: 'Dune', author: 'F', meta: { isbn: '9780441013593' } }])).toEqual([]);
  });

  test('to-read and currently-reading map to the app shelves', () => {
    const csv = `${GR_HEAD}\nA,X,,,0,1,,,to-read,,,\nB,X,,,0,1,,,currently-reading,,,\nC,X,,,0,1,,,dnf,,,`;
    expect(goodreadsBooks(csv, []).map((b) => b.shelf)).toEqual(['want', 'current', 'want']);
  });

  test('a byte-order mark, a duplicate row and a bad date are handled', () => {
    const csv = `${GR_HEAD}\nA,X,,,0,1,2020/13/45,,read,,,\nA,X,,,0,1,,,read,,,`;
    const books = goodreadsBooks(csv, []);
    expect(books).toHaveLength(1);
    expect(books[0].finished).toBe('');
  });

  test('a file that is not a Goodreads export is refused', () => {
    expect(() => goodreadsBooks('name,age\nx,1', [])).toThrow(/Goodreads/);
    expect(() => importGoodreads(memoryDb(), '')).toThrow(/Goodreads/);
  });

  test('importGoodreads is idempotent and keeps reviews as notes', () => {
    const db = memoryDb();
    const csv = `${GR_HEAD}\nDune,Frank Herbert,,,5,688,2020/03/04,2020/01/01,read,"Sand.<br/>More <b>sand</b>.",1965,Ace`;
    expect(importGoodreads(db, csv)).toMatchObject({ books: 1, notes: 1 });
    expect(importGoodreads(db, csv)).toMatchObject({ books: 0, notes: 0 });
    expect(readLibrary(db).notes[0]).toMatchObject({ text: 'Sand.\nMore sand.', date: '2020-03-04' });
  });
});

describe('parseCSV', () => {
  test('plain rows', () => {
    expect(parseCSV('a,b\n1,2')).toEqual([['a', 'b'], ['1', '2']]);
  });
  test('quotes, escaped quotes, commas and newlines inside cells', () => {
    expect(parseCSV('"a, b","say ""hi""","two\nlines"')).toEqual([['a, b', 'say "hi"', 'two\nlines']]);
  });
  test('Windows line endings and a trailing newline', () => {
    expect(parseCSV('a,b\r\n1,2\r\n')).toEqual([['a', 'b'], ['1', '2']]);
  });
  test('empty cells and empty input', () => {
    expect(parseCSV('a,,c')).toEqual([['a', '', 'c']]);
    expect(parseCSV('')).toEqual([]);
  });
});

describe('bookKey and splitSeries', () => {
  test('bookKey ignores case, punctuation, accents and series tags', () => {
    expect(bookKey('Golden Son (Red Rising Saga, #2)', 'Pierce Brown')).toBe(bookKey('golden son', 'pierce brown'));
    expect(bookKey('Les Misérables', 'Victor Hugo')).toBe(bookKey('Les Miserables', 'Victor Hugo'));
  });
  test('bookKey tells different authors apart', () => {
    expect(bookKey('Dune', 'Frank Herbert')).not.toBe(bookKey('Dune', 'Brian Herbert'));
  });
  test('splitSeries takes the series out of a title', () => {
    expect(splitSeries('Golden Son (Red Rising Saga, #2)')).toEqual({ title: 'Golden Son', series: { name: 'Red Rising Saga', position: 2 } });
    expect(splitSeries('The Fellowship (LOTR #1.5)')).toEqual({ title: 'The Fellowship', series: { name: 'LOTR', position: 1.5 } });
  });
  test('splitSeries leaves an ordinary title, or a bracket without a number, alone', () => {
    expect(splitSeries('Small Fry')).toEqual({ title: 'Small Fry' });
    expect(splitSeries('Dune (Deluxe Edition)')).toEqual({ title: 'Dune (Deluxe Edition)' });
  });
});

describe('sessionsCSV, libraryCSV and notesMarkdown', () => {
  const lib = (db: Db = loaded()) => readLibrary(db);
  test('one row per session, with laps', () => {
    const db = loaded();
    W.logSession(db, { id: 'x', book_id: 'b1', at: '2026-12-07T03:00:00Z', start_page: 286, end_page: 306, seconds: 1200, splits: [{ pages: 10, seconds: 600 }, { pages: 10, seconds: 600 }] });
    const rows = sessionsCSV(lib(db)).trim().split('\r\n');
    expect(rows).toHaveLength(6);
    expect(rows.at(-1)).toContain('10:600 10:600');
  });
  test('the library CSV uses Goodreads columns and imports back', () => {
    const csv = libraryCSV(lib());
    expect(csv.split('\r\n')[0]).toContain('Exclusive Shelf');
    expect(goodreadsBooks(csv, []).map((b) => b.title)).toEqual(['Red Rising', 'Small Fry', 'Golden Son']);
  });
  test('cells that would run as spreadsheet formulas are defused', () => {
    const db = memoryDb();
    W.addBook(db, { id: 'x', title: '=HYPERLINK("evil")', author: '+1' });
    const row = libraryCSV(readLibrary(db)).split('\r\n')[1];
    expect(row.startsWith(`"'=HYPERLINK(""evil"")"`)).toBe(true);
    expect(row).toContain("'+1");
  });
  test('notes as Markdown, quotes as block quotes, books without notes left out', () => {
    const db = loaded();
    W.addNote(db, { id: 'q', book_id: 'b1', kind: 'quote', text: 'Break\nthe chains.', page: 12, at: '2026-12-06T02:00:00Z' });
    W.addNote(db, { id: 'n', book_id: 'b1', kind: 'note', text: 'Darrow.', page: null, at: '2026-12-06T02:05:00Z' });
    const md = notesMarkdown(lib(db));
    expect(md).toContain('## Red Rising, Pierce Brown');
    expect(md).toContain('> Break\n> the chains.');
    expect(md).toContain('- 2026-12-05: Darrow.');
    expect(md).not.toContain('Small Fry');
  });
  test('an empty library exports headers only', () => {
    const empty = readLibrary(memoryDb());
    expect(sessionsCSV(empty).trim().split('\r\n')).toHaveLength(1);
    expect(notesMarkdown(empty)).toBe('# Notes and quotes\n');
  });
});
