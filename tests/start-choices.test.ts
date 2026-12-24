// Which books Start reading offers, and the official covers of a work.
import { describe, expect, test } from '@jest/globals';
import { createCatalog, officialCovers, type CatalogCache, type Edition } from '../lib/catalog';
import { cleanCover } from '../lib/clean';
import { importLibrary } from '../lib/db/import';
import { readLibrary } from '../lib/db/read';
import * as W from '../lib/db/write';
import { startChoices } from '../lib/start';
import type { Book } from '../lib/types';
import { memoryDb } from './sqlite';

const b = (id: string, shelf: Book['shelf']) => ({ id, shelf }) as Book;

describe('startChoices', () => {
  test('unfinished books are offered, the chosen one first', () => {
    expect(startChoices([b('a', 'current'), b('b', 'want'), b('c', 'current')], 'c').map((x) => x.id)).toEqual(['c', 'a', 'b']);
  });
  test('finished books are left out, unless one is the chosen book', () => {
    expect(startChoices([b('a', 'read'), b('b', 'current')], 'b').map((x) => x.id)).toEqual(['b']);
    expect(startChoices([b('a', 'read'), b('b', 'current')], 'a').map((x) => x.id)).toEqual(['a', 'b']);
  });
  test('no books, or no chosen book, is fine', () => {
    expect(startChoices([], undefined)).toEqual([]);
    expect(startChoices([b('a', 'current'), b('b', 'current')]).map((x) => x.id)).toEqual(['a', 'b']);
  });
});

const ed = (key: string, coverId: number | null, extra: Partial<Edition> = {}): Edition => ({ key, title: 'T', publisher: '', year: '', pages: 0, isbn: '', coverId, format: '', audio: false, languages: [], ...extra });

describe('officialCovers', () => {
  test('edition covers come with their printing, each image once, and the work covers (translations) are left out', () => {
    const out = officialCovers([ed('a', 11, { publisher: 'Del Rey', year: '2014' }), ed('b', 12), ed('c', 11)], [12, 13]);
    expect(out).toEqual([
      { cover: 'ol:11', label: 'Del Rey, 2014' },
      { cover: 'ol:12', label: 'T' },
    ]);
  });
  test('when no edition has a cover, the work covers are the fallback', () => {
    expect(officialCovers([ed('a', null)], [13, 13, 14])).toEqual([{ cover: 'ol:13', label: '' }, { cover: 'ol:14', label: '' }]);
  });
  test('editions without a cover, and bad ids (-1, 0, text), are dropped', () => {
    expect(officialCovers([ed('a', null)], [-1, 0, '5', 1.5, null])).toEqual([]);
  });
  test('a work without covers, or a non-list, gives what the editions have', () => {
    expect(officialCovers([ed('a', 3)], undefined)).toEqual([{ cover: 'ol:3', label: 'T' }]);
    expect(officialCovers([], {})).toEqual([]);
  });
});

describe('catalog.covers', () => {
  const memory = (): CatalogCache => {
    const m = new Map<string, { body: string; at: number }>();
    return { get: (u) => m.get(u), set: (u, body, at) => void m.set(u, { body, at }) };
  };
  const fetcher = (async (url: string) => {
    if (/OL1W\/editions\.json/.test(url)) return new Response(JSON.stringify({ entries: [{ key: '/books/OL1M', covers: [101], publishers: ['Del Rey'], publish_date: '2014' }, { key: '/books/OL2M', covers: [-1], number_of_pages: 300 }] }));
    if (/works\/OL1W\.json/.test(url)) return new Response(JSON.stringify({ covers: [101, 202] }));
    return new Response('', { status: 404 });
  }) as unknown as typeof fetch;

  test('lists each official cover of a work once', async () => {
    const cat = createCatalog({ cache: memory(), fetcher });
    expect((await cat.covers('OL1W')).map((c) => c.cover)).toEqual(['ol:101']);
  });
  test('a work Open Library does not know has no covers', async () => {
    const cat = createCatalog({ cache: memory(), fetcher });
    expect(await cat.covers('OL9W')).toEqual([]);
  });
});

describe('choosing an official cover', () => {
  const history = { started: '2020-05-01', finished: '2020-05-12', score: 7 };
  test('only the cover changes: pages, progress and history stay', () => {
    const db = memoryDb();
    W.addBook(db, { id: 'x', title: 'Old', shelf: 'current', total_pages: 300, cover: 'ol:1', meta: { work: 'OL1W', history } });
    W.updateBook(db, 'x', { current_page: 120 });
    W.updateBook(db, 'x', { cover: 'ol:202' });
    const x = readLibrary(db).books.find((k) => k.id === 'x')!;
    expect(x).toMatchObject({ cover: 'ol:202', total_pages: 300, current_page: 120 });
    expect(x.meta).toEqual({ work: 'OL1W', history });
  });
  test('only catalogue or stored covers are accepted, never a web address', () => {
    expect(cleanCover('ol:202')).toBe('ol:202');
    expect(cleanCover('https://example.com/a.jpg')).toBe('');
  });
});

describe('page count stays editable after an ISBN edition is chosen', () => {
  test('choosing an edition, then typing a different count by hand, saves it', () => {
    const db = memoryDb();
    W.addBook(db, { id: 'p', title: 'P', shelf: 'current', total_pages: 380, meta: { work: 'OL1W', history: { started: '2020-01-01', finished: '2020-01-09', score: 5 } } });
    W.updateBook(db, 'p', { current_page: 100 });
    W.setEdition(db, 'p', { meta: { work: 'OL1W', edition: 'OL5M', isbn: '9780345539786' }, cover: 'ol:7', total_pages: 416 });
    expect(readLibrary(db).books[0]).toMatchObject({ total_pages: 416, cover: 'ol:7' });
    W.updateBook(db, 'p', { total_pages: 402, current_page: 150, confirm_pages: true });
    const p = readLibrary(db).books[0];
    expect(p).toMatchObject({ total_pages: 402, current_page: 150, cover: 'ol:7' });
    expect(p.meta).toMatchObject({ edition: 'OL5M', isbn: '9780345539786', history: { score: 5 } });
  });
  test('a typed count below the page already reached is refused', () => {
    const db = memoryDb();
    W.addBook(db, { id: 'p', title: 'P', shelf: 'current', total_pages: 416 });
    W.updateBook(db, 'p', { current_page: 300 });
    expect(() => W.updateBook(db, 'p', { total_pages: 200 })).toThrow("Current page can't be past page 200.");
  });
});
