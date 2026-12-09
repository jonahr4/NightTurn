// The backup the Maestro import flow uses (.maestro/fixtures). If the import format moves on,
// this fails here in a second instead of on the emulator overnight.
import { describe, expect, test } from '@jest/globals';
import fs from 'node:fs';
import path from 'node:path';
import { importLibrary } from '../lib/db/import';
import { readLibrary } from '../lib/db/read';
import { memoryDb, seed } from './sqlite';

const fixture = () => JSON.parse(fs.readFileSync(path.join(__dirname, '..', '.maestro', 'fixtures', 'maestro-backup.json'), 'utf8'));

describe('Maestro backup fixture', () => {
  test('imports one book and one session into the seed library, which is what the flow expects to read', () => {
    const db = memoryDb();
    importLibrary(db, seed());
    expect(importLibrary(db, fixture())).toEqual({ books: 1, sessions: 1, notes: 0, skipped: 0 });
    expect(readLibrary(db).books.find((b) => b.id === 'maestro-b1')?.current_page).toBe(20);
  });

  test('importing it a second time adds nothing', () => {
    const db = memoryDb();
    importLibrary(db, fixture());
    expect(importLibrary(db, fixture())).toEqual({ books: 0, sessions: 0, notes: 0, skipped: 0 });
  });

  test('imports into an empty library too (a fresh install without the seed)', () => {
    const db = memoryDb();
    expect(importLibrary(db, fixture()).books).toBe(1);
  });

  test('uses ids that cannot collide with the seed library', () => {
    const ids = new Set(seed().books.map((b: { id: string }) => b.id));
    for (const b of fixture().books) expect(ids.has(b.id)).toBe(false);
  });
});
