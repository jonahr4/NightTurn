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

describe('chosen covers', () => {
  test('a book added from search follows the default; its Open Library picture only stands in', async () => {
    routes = workRoutes();
    const id = await L.addFromCatalog(card());
    const b = lib().books.find((x) => x.id === id)!;
    expect(b.cover).toBe('ol:501');
    expect(b.meta?.cover_chosen).toBeUndefined();
  });

  test('a picked or scanned edition is the reader\'s choice: its cover shows, not the default', async () => {
    routes = workRoutes();
    const picked = lib().books.find((x) => x.id === 'b2')!;
    await L.applyEdition(picked.id, card({ key: '/works/OL1W', title: 'Small Fry' }), edition);
    expect(lib().books.find((x) => x.id === 'b2')).toMatchObject({ cover: 'ol:502', meta: { cover_chosen: true } });
    const scanned: Card = { ...card(), edition: edition.key, isbn: edition.isbn, coverId: edition.coverId, exact: edition };
    const id = (await L.addFromCatalog(scanned))!;
    expect(lib().books.find((x) => x.id === id)!.meta?.cover_chosen).toBe(true);
  });

  test('a cover picked in Change cover replaces the default; going back to the default keeps everything else', async () => {
    routes = workRoutes();
    const id = (await L.addFromCatalog(card()))!;
    const before = lib().books.find((x) => x.id === id)!;
    L.useOfficialCover(id, 'ap:Publication1/v4/aa/x.jpg');
    expect(lib().books.find((x) => x.id === id)).toMatchObject({ cover: 'ap:Publication1/v4/aa/x.jpg', meta: { cover_chosen: true } });
    L.useDefaultCoverAgain(id);
    const after = lib().books.find((x) => x.id === id)!;
    expect(after.meta?.cover_chosen).toBeUndefined();
    expect({ ...after, cover: before.cover }).toEqual(before);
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
