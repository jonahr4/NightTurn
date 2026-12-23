// Catalogue lookups that end in a library change (lib/library.ts), with the store and the
// on-disk cover copies replaced by a test database.
import { beforeAll, beforeEach, describe, expect, jest, test } from '@jest/globals';
import { toCard, type Card, type Edition } from '../lib/catalog';
import { importLibrary } from '../lib/db/import';
import { readLibrary } from '../lib/db/read';
import * as W from '../lib/db/write';
import { memoryDb, seed } from './sqlite';

const mockState: { db: ReturnType<typeof memoryDb> | null } = { db: null };
jest.mock('../lib/store', () => {
  const { readLibrary: read } = jest.requireActual<typeof import('../lib/db/read')>('../lib/db/read');
  return {
    database: () => mockState.db,
    act: (change: (db: unknown) => unknown) => change(mockState.db),
    useStore: { getState: () => ({ lib: read(mockState.db!) }) },
  };
});
jest.mock('../lib/covers', () => ({ keepCover: jest.fn(async () => {}) }));

/** Open Library answers, by URL. Swap entries per test. */
let routes: [RegExp, unknown][] = [];
let online = true;
let L: typeof import('../lib/library');
beforeAll(() => {
  globalThis.fetch = (async (url: string) => {
    if (!online) throw new TypeError('Network request failed');
    const hit = routes.find(([re]) => re.test(String(url)));
    if (hit && typeof hit[1] === 'number') return new Response('', { status: hit[1] });
    return hit ? new Response(JSON.stringify(hit[1])) : new Response('', { status: 404 });
  }) as typeof fetch;
  L = require('../lib/library');
});
beforeEach(() => {
  mockState.db = memoryDb();
  importLibrary(mockState.db, seed());
  online = true;
  routes = [];
});

const lib = () => readLibrary(mockState.db!);
const card = (over: object = {}): Card => toCard({ key: '/works/OL50W', title: 'Morning Star', author_name: ['Pierce Brown'], author_key: ['OL7621609A'], cover_i: 501, number_of_pages_median: 525, language: ['eng'], ...over })!;
const workRoutes = (work = 'OL50W', title = 'Morning Star'): [RegExp, unknown][] => [
  [new RegExp(`works/${work}\\.json`), { title, description: 'Darrow rises.', subjects: ['Science fiction'] }],
  [/ratings\.json/, { summary: { average: 4.5, count: 100 } }],
  [/search\.json/, { docs: [{ key: `/works/${work}`, title, author_name: ['Pierce Brown'], cover_i: 501, number_of_pages_median: 525, language: ['eng'] }] }],
];
const edition: Edition = { key: 'OL51M', title: 'Morning Star', publisher: 'Del Rey', year: '2016', pages: 544, isbn: '9780345539847', coverId: 502, format: 'Paperback', audio: false, languages: ['eng'] };

describe('addFromCatalog', () => {
  test('one tap adds the book with its cover, length and details', async () => {
    routes = workRoutes();
    const id = (await L.addFromCatalog(card()))!;
    const b = lib().books.find((x) => x.id === id)!;
    expect(b).toMatchObject({ title: 'Morning Star', author: 'Pierce Brown', shelf: 'want', total_pages: 525, cover: 'ol:501' });
    expect(b.meta).toMatchObject({ work: 'OL50W', description: 'Darrow rises.', rating: 4.5, pages_estimated: true });
  });

  test('with a chosen edition, its length is not an estimate', async () => {
    routes = workRoutes();
    const id = (await L.addFromCatalog(card(), edition, 'current'))!;
    const b = lib().books.find((x) => x.id === id)!;
    expect(b).toMatchObject({ shelf: 'current', total_pages: 544, cover: 'ol:502' });
    expect(b.meta).toMatchObject({ edition: 'OL51M', isbn: '9780345539847', publisher: 'Del Rey' });
    expect(b.meta?.pages_estimated).toBeUndefined();
  });

  test('a scanned book is added as the edition scanned, not the catalogue\'s usual one', async () => {
    // The work's search entry points at a different printing than the barcode.
    routes = workRoutes();
    routes[2] = [/search\.json/, { docs: [{ key: '/works/OL50W', title: 'Morning Star', author_name: ['Pierce Brown'], cover_i: 501, number_of_pages_median: 525, language: ['eng'], editions: { docs: [{ key: '/books/OL1M', cover_i: 501, isbn: ['9780000000001'], language: ['eng'] }] } }] }];
    const scanned: Card = { ...card(), edition: edition.key, isbn: edition.isbn, pages: edition.pages, coverId: edition.coverId, publisher: edition.publisher, exact: edition };
    const id = (await L.addFromCatalog(scanned))!;
    const b = lib().books.find((x) => x.id === id)!;
    expect(b).toMatchObject({ total_pages: 544, cover: 'ol:502' });
    expect(b.meta).toMatchObject({ edition: 'OL51M', isbn: '9780345539847', publisher: 'Del Rey' });
    expect(b.meta?.pages_estimated).toBeUndefined();
  });

  test('a book already on a shelf is not added again', async () => {
    const owned = lib().books.find((b) => b.id === 'b3')!;
    expect(await L.addFromCatalog(card({ key: `/works/${owned.meta!.work}`, title: 'Golden Son' }))).toBe('b3');
    expect(lib().books).toHaveLength(3);
  });

  test('a double tap adds it once', async () => {
    routes = workRoutes();
    const [a, b] = await Promise.all([L.addFromCatalog(card()), L.addFromCatalog(card())]);
    expect(lib().books.filter((x) => x.title === 'Morning Star')).toHaveLength(1);
    expect([a, b].filter(Boolean)).toHaveLength(1);
  });

  test('offline, the card alone is enough', async () => {
    online = false;
    const id = (await L.addFromCatalog(card()))!;
    expect(lib().books.find((x) => x.id === id)).toMatchObject({ title: 'Morning Star', total_pages: 525, cover: 'ol:501' });
  });
});

describe('applyEdition', () => {
  test('points the book at the chosen edition', async () => {
    routes = workRoutes('OL1W', 'Small Fry');
    await L.applyEdition('b2', card({ key: '/works/OL1W', title: 'Small Fry' }), edition);
    expect(lib().books.find((b) => b.id === 'b2')).toMatchObject({ total_pages: 544, cover: 'ol:502' });
  });

  test("keeps the book's history", async () => {
    const history = { started: '2020-06-01', finished: '2020-06-08', score: 8 };
    W.addBook(mockState.db!, { id: 'old', title: 'Morning Star', shelf: 'read', total_pages: 525, finished: '2020-06-08', meta: { work: 'OL50W', history } });
    routes = workRoutes();
    await L.applyEdition('old', card(), edition);
    expect(lib().books.find((b) => b.id === 'old')!.meta?.history).toEqual(history);
  });

  test('a missing book is an error', async () => {
    routes = workRoutes();
    await expect(L.applyEdition('nope', card(), edition)).rejects.toThrow(/no longer exists/);
  });
});

describe('refreshCovers', () => {
  const ART = 'https://is1-ssl.mzstatic.com/image/thumb/Publication1/v4/aa/bb/x/9780345539793.jpg/100x100bb.jpg';
  const shelf = () => {
    mockState.db = memoryDb();
    W.addBook(mockState.db, { id: 'rr', title: 'Red Rising', author: 'Pierce Brown', cover: 'ol:7', total_pages: 382, shelf: 'current' });
    W.addBook(mockState.db, { id: 'pz', title: 'Planning and zoning for farmland protection', author: 'Tom Daniels', cover: '' });
    W.addBook(mockState.db, { id: 'gw', title: 'Good Wives', author: 'Louisa May Alcott', cover: 'ol:9' });
  };
  const stores = (apple: unknown = { results: [{ trackName: 'Red Rising', artistName: 'Pierce Brown', artworkUrl100: ART }] }): [RegExp, unknown][] => [
    [/itunes\.apple\.com/, apple],
    [/googleapis\.com.*Good%20Wives/, { items: [{ id: 'gw1AAAAAAAAJ', volumeInfo: { title: 'Good Wives', authors: ['Louisa May Alcott'], language: 'en', imageLinks: { thumbnail: 'x' } } }] }],
    [/googleapis\.com/, { items: [] }],
  ];
  const covers = () => Object.fromEntries(lib().books.map((b) => [b.id, b.cover]));
  const quick = { pause: 0, wait: async () => {} };
  // An earlier offline test leaves Apple and Google resting for ten minutes: each test gets a fresh catalogue.
  let R: typeof import('../lib/library');
  beforeEach(() => {
    jest.isolateModules(() => {
      R = require('../lib/library');
    });
  });

  test('every book gets the new default; a book neither store lists keeps its cover; only covers change', async () => {
    shelf();
    routes = stores();
    await R.refreshCovers(quick.pause, quick.wait);
    expect(covers()).toEqual({ rr: 'ap:Publication1/v4/aa/bb/x/9780345539793.jpg', pz: '', gw: 'gv:gw1AAAAAAAAJ' });
    expect(lib().books.find((b) => b.id === 'rr')).toMatchObject({ title: 'Red Rising', total_pages: 382, shelf: 'current' });
    expect(lib().settings.covers_v).toBe(R.COVERS_VERSION);
  });

  test('done once: a cover picked afterwards is left alone', async () => {
    shelf();
    routes = stores();
    await R.refreshCovers(quick.pause, quick.wait);
    W.updateBook(mockState.db!, 'rr', { cover: 'ol:7' });
    await R.refreshCovers(quick.pause, quick.wait);
    expect(covers().rr).toBe('ol:7');
  });

  test('while Apple is down nothing is decided for the books it would have answered, and it runs again next time', async () => {
    shelf();
    routes = stores(503);
    await R.refreshCovers(quick.pause, quick.wait);
    expect(covers()).toEqual({ rr: 'ol:7', pz: '', gw: 'ol:9' });
    expect(lib().settings.covers_v).toBeUndefined();
  });

  test('offline, nothing changes', async () => {
    shelf();
    online = false;
    await R.refreshCovers(quick.pause, quick.wait);
    expect(covers()).toEqual({ rr: 'ol:7', pz: '', gw: 'ol:9' });
    expect(lib().settings.covers_v).toBeUndefined();
  });

  test('waits between books, to stay inside Apple\'s limit', async () => {
    shelf();
    routes = stores();
    const waits: number[] = [];
    await R.refreshCovers(3000, async (ms) => void waits.push(ms));
    expect(waits).toEqual([3000, 3000, 3000]);
  });
});

describe('enrich', () => {
  test('a book with no catalogue record gets one, filling only gaps', async () => {
    W.addBook(mockState.db!, { id: 'bare', title: 'Morning Star', author: 'Pierce Brown' });
    routes = workRoutes();
    await L.enrich();
    const b = lib().books.find((x) => x.id === 'bare')!;
    expect(b).toMatchObject({ cover: 'ol:501', total_pages: 525 });
    expect(b.meta).toMatchObject({ work: 'OL50W', pages_estimated: true });
    expect(b.meta!.checked).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });

  test('nothing found is remembered, and the book is not asked about again this month', async () => {
    W.addBook(mockState.db!, { id: 'bare', title: 'Something Obscure', author: 'Nobody' });
    routes = [[/search\.json/, { docs: [] }]];
    await L.enrich();
    expect(lib().books.find((x) => x.id === 'bare')!.meta).toEqual({ checked: expect.any(String) });
    routes = workRoutes();
    await L.enrich();
    expect(lib().books.find((x) => x.id === 'bare')!.meta?.work).toBeUndefined();
  });

  test('offline, nothing changes and nothing throws', async () => {
    W.addBook(mockState.db!, { id: 'bare', title: 'Morning Star', author: 'Pierce Brown' });
    online = false;
    const before = lib();
    await expect(L.enrich()).resolves.toBeUndefined();
    expect(lib()).toEqual(before);
  });

  test('only a few books per run', async () => {
    for (let i = 0; i < 5; i++) W.addBook(mockState.db!, { id: `bare${i}`, title: `Unknown ${i}` });
    routes = [[/search\.json/, { docs: [] }]];
    await L.enrich(2);
    expect(lib().books.filter((b) => b.id.startsWith('bare') && b.meta?.checked).length).toBe(2);
  });

  test('a strict match: a different book with a similar title is not taken', async () => {
    W.addBook(mockState.db!, { id: 'bare', title: 'Morning Star', author: 'Pierce Brown' });
    routes = [[/search\.json/, { docs: [{ key: '/works/OL60W', title: 'Morning Star', author_name: ['Someone Else'], cover_i: 9, language: ['eng'] }] }]];
    await L.enrich();
    expect(lib().books.find((x) => x.id === 'bare')!.cover).toBe('');
  });
});
