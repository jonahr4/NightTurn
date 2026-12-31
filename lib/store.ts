// SQLite is the truth. This holds the latest snapshot of it for rendering:
// every change goes to the database first, then the snapshot is read again.
import { create } from 'zustand';
import type { Db } from './db/driver';
import { readLive, saveLive } from './db/live';
import { openLibraryDb } from './db/open';
import { readLibrary } from './db/read';
import { stampChanges } from './sync/clock';
import type { CloudBuild } from './sync/build';
import type { SyncReport } from './sync/types';
import type { Live, Verdict } from './timer';
import { DEFAULT_SETTINGS, type LapUnit, type Library, type Scheme } from './types';

/** The checked Start form, held while the timer screen comes up and the countdown runs. */
export type PendingStart = { bookId: string; page: number; pages: number; size: number; unit: LapUnit; percent: number };

type State = {
  ready: boolean;
  failed: string;
  lib: Library;
  live: Live | null;
  /** Set when Start the clock is pressed: the timer screen opens, and the clock starts when the countdown ends. */
  pending: PendingStart | null;
  /** A timer found on disk at launch, waiting for a decision. */
  recovered: boolean;
  /** The lap just recorded, shown briefly on the timer. */
  verdict: Verdict | null;
  /** The library as it was before the last logged session, for its recap. */
  before: Library | null;
  /** How the last iCloud sync went. Null where there is no iCloud (web, Expo Go) or before the first. */
  sync: SyncReport | null;
  /** True once this build has an iCloud transport running. */
  cloud: boolean;
  /** Whether this build can sync at all, and if not, why (Expo Go, no module, no container). */
  build: CloudBuild;
  /** When a sync round last finished (ms), from the engine. Null before the first. */
  syncedAt: number | null;
  /** Light or dark, as the device reports it (theme/system.ts). Only the System theme looks at it. */
  scheme: Scheme;
};

const empty: Library = { books: [], sessions: [], notes: [], hidden: [], settings: DEFAULT_SETTINGS };

export const useStore = create<State>(() => ({ ready: false, failed: '', lib: empty, live: null, pending: null, recovered: false, verdict: null, before: null, sync: null, cloud: false, build: 'otherPlatform', syncedAt: null, scheme: 'dark' }));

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

let written = () => {};
/** Called after every change, so sync can send it. */
export function whenWritten(fn: () => void) {
  written = fn;
}

/** Apply a change to the database and re-read it. Throws, changing nothing, if invalid. */
export function act<T>(change: (db: Db) => T): T {
  const out = change(database());
  // The edit's sync version is its moment, not whenever sync next runs.
  stampChanges(database(), Date.now());
  refresh();
  written();
  return out;
}

/** Read the library again, after a change made here or one arriving from another device. */
export function refresh() {
  useStore.setState({ lib: readLibrary(database()), live: readLive(database()) });
}

/** Timer changes touch only the live row, so a lap never re-reads the library. */
export function setLive(live: Live) {
  saveLive(database(), live);
  useStore.setState({ live });
}

export const useLib = () => useStore((s) => s.lib);
export const useLive = () => useStore((s) => s.live);
export const useBook = (id: string | undefined) => useStore((s) => s.lib.books.find((b) => b.id === id));
