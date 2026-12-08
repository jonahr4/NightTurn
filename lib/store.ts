// SQLite is the truth. This holds the latest snapshot of it for rendering:
// every change goes to the database first, then the snapshot is read again.
import { create } from 'zustand';
import type { Db } from './db/driver';
import { readLive, saveLive } from './db/live';
import { openLibraryDb } from './db/open';
import { readLibrary } from './db/read';
import type { Live, Verdict } from './timer';
import { DEFAULT_SETTINGS, type Library } from './types';

type State = {
  ready: boolean;
  failed: string;
  lib: Library;
  live: Live | null;
  /** A timer found on disk at launch, waiting for a decision. */
  recovered: boolean;
  /** The lap just recorded, shown briefly on the timer. */
  verdict: Verdict | null;
  /** The library as it was before the last logged session, for its recap. */
  before: Library | null;
};

const empty: Library = { books: [], sessions: [], notes: [], hidden: [], settings: DEFAULT_SETTINGS };

export const useStore = create<State>(() => ({ ready: false, failed: '', lib: empty, live: null, recovered: false, verdict: null, before: null }));

let db: Db | null = null;
export function database(): Db {
  if (!db) throw new Error('The library is not open yet.');
  return db;
}

let booting: Promise<void> | null = null;
export function boot() {
  booting ??= (async () => {
    try {
      db = await openLibraryDb();
      const live = readLive(db);
      useStore.setState({ ready: true, lib: readLibrary(db), live, recovered: !!live });
    } catch (e) {
      booting = null;
      useStore.setState({ failed: e instanceof Error ? e.message : String(e) });
    }
  })();
  return booting;
}

/** Apply a change to the database and re-read it. Throws, changing nothing, if invalid. */
export function act<T>(change: (db: Db) => T): T {
  const out = change(database());
  useStore.setState({ lib: readLibrary(database()), live: readLive(database()) });
  return out;
}

/** Timer changes touch only the live row, so a lap never re-reads the library. */
export function setLive(live: Live) {
  saveLive(database(), live);
  useStore.setState({ live });
}

export const useLib = () => useStore((s) => s.lib);
export const useLive = () => useStore((s) => s.live);
export const useBook = (id: string | undefined) => useStore((s) => s.lib.books.find((b) => b.id === id));
