// The one "back up now" path, shared by Tonight's reminder and Settings, Your data.
import { beforeAll, beforeEach, describe, expect, jest, test } from '@jest/globals';

const mockShare = jest.fn<(name: string, content: string, mime: string, uti: string) => Promise<void>>();
jest.mock('../lib/files', () => ({ shareText: (...a: [string, string, string, string]) => mockShare(...a) }));
jest.mock('../lib/covers', () => ({ readCoverData: () => null }));
jest.mock('../lib/db/open', () => ({
  openLibraryDb: async () => {
    const { memoryDb, seed } = require('./sqlite');
    const db = memoryDb();
    require('../lib/db/import').importLibrary(db, seed());
    return db;
  },
}));

let store: typeof import('../lib/store');
let backUpNow: typeof import('../lib/backupFile').backUpNow;
beforeAll(async () => {
  store = require('../lib/store');
  backUpNow = require('../lib/backupFile').backUpNow;
  await store.boot();
});
beforeEach(() => {
  mockShare.mockReset();
  store.database().runSync("DELETE FROM settings WHERE key = 'backup'", []);
  store.refresh();
});

describe('backUpNow', () => {
  test('shares the whole library as dated JSON, then marks it backed up', async () => {
    mockShare.mockResolvedValue();
    await backUpNow('2026-12-24');
    expect(mockShare).toHaveBeenCalledTimes(1);
    const [name, content, mime] = mockShare.mock.calls[0];
    expect(name).toBe('nightturn-backup-2026-12-24.json');
    expect(mime).toBe('application/json');
    const data = JSON.parse(content);
    expect(data.books.length).toBe(store.useStore.getState().lib.books.length);
    expect(store.useStore.getState().lib.settings.backup?.last).toBeTruthy();
  });

  test('a failed share throws and marks nothing', async () => {
    mockShare.mockRejectedValue(new Error('Sharing is not available on this device.'));
    await expect(backUpNow('2026-12-24')).rejects.toThrow('Sharing is not available');
    expect(store.useStore.getState().lib.settings.backup?.last || '').toBe('');
  });
});
