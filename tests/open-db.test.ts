// First launch (lib/db/open.ts): the seed library comes in once, into an empty database, and never
// again. Every Maestro flow starts from a fresh install and counts on that seed (Red Rising at page
// 286, four sessions), and a reader who deletes a seed book must not see it come back.
import { afterEach, describe, expect, jest, test } from '@jest/globals';
import type { Db } from '../lib/db/driver';

let mockFile: Db | null = null;
jest.mock('expo-sqlite', () => ({
  openDatabaseAsync: async () => {
    // One database for the whole test, like the file on the phone between launches.
    mockFile ??= require('./sqlite').memoryDb();
    return mockFile;
  },
}));

const open = async (seed = '1') => {
  process.env.EXPO_PUBLIC_INCLUDE_SEED = seed;
  let db!: Db;
  await jest.isolateModulesAsync(async () => {
    db = await require('../lib/db/open').openLibraryDb();
  });
  return db;
};
const read = (db: Db) => require('../lib/db/read').readLibrary(db);

afterEach(() => {
  mockFile = null;
  delete process.env.EXPO_PUBLIC_INCLUDE_SEED;
});

describe('opening the library', () => {
  test('a fresh install gets the seed library: what every Maestro flow starts from', async () => {
    const lib = read(await open());
    expect(lib.books.find((b: { title: string }) => b.title === 'Red Rising')).toMatchObject({ shelf: 'current', current_page: 286, total_pages: 380 });
    expect(lib.books.filter((b: { shelf: string }) => b.shelf === 'want')).toHaveLength(2);
    expect(lib.sessions).toHaveLength(4);
  });

  test('the seed comes in once: a seed book removed afterwards stays removed on the next launch', async () => {
    const db = await open();
    const want = read(db).books.filter((b: { shelf: string }) => b.shelf === 'want');
    for (const b of want) require('../lib/db/write').deleteBook(db, b.id);
    const again = read(await open());
    expect(again.books.map((b: { title: string }) => b.title)).toEqual(['Red Rising']);
    expect(again.sessions).toHaveLength(4);
  });

  test('a library that already has books is left alone, and is not seeded later either', async () => {
    mockFile = require('./sqlite').memoryDb();
    require('../lib/db/write').addBook(mockFile, { id: 'mine', title: 'My Own', author: 'Me', total_pages: 100, shelf: 'want' });
    const lib = read(await open());
    expect(lib.books.map((b: { id: string }) => b.id)).toEqual(['mine']);
    mockFile!.runSync('DELETE FROM books', []);
    expect(read(await open()).books).toHaveLength(0);
  });

  test('a build without the seed (EXPO_PUBLIC_INCLUDE_SEED=0) starts empty, so the welcome shows', async () => {
    const lib = read(await open('0'));
    expect(lib.books).toHaveLength(0);
    expect(require('../lib/welcome').shouldWelcome(lib)).toBe(true);
  });
});
