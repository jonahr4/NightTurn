// The shapes shared by the sync engine and whatever carries records to iCloud: the
// native CloudKit module on the phone (`modules/marginalia-sync`), a fake cloud in tests.

export type Kind = 'book' | 'session' | 'note' | 'setting' | 'hidden';
export const KINDS: Kind[] = ['book', 'session', 'note', 'setting', 'hidden'];

export type SyncRecord = {
  kind: Kind;
  /** The row's own id (a setting's key, a hidden work's id). */
  id: string;
  /** Stamped from the sync clock when the change was made. Higher wins. */
  version: number;
  /** The device that made this version. Breaks ties between equal versions. */
  device: string;
  deleted: boolean;
  /** The row, as stored. Absent on deletions. */
  fields?: Record<string, unknown>;
  /** The server's change tag for the copy this version was based on. Opaque. */
  tag?: string | null;
};

/** CloudKit's account statuses. `temporarilyUnavailable`: signed in, but iOS wants the password
 * again. `couldNotDetermine`: iOS couldn't say this time; try again later. */
export type AccountStatus = 'available' | 'noAccount' | 'restricted' | 'temporarilyUnavailable' | 'couldNotDetermine';

export type SaveResult =
  | { kind: Kind; id: string; ok: true; tag: string }
  | { kind: Kind; id: string; ok: false; conflict: SyncRecord }
  | { kind: Kind; id: string; ok: false; error: string };

export interface Transport {
  /** The iCloud account on this device. `user` identifies it without naming anyone. */
  account(): Promise<{ status: AccountStatus; user?: string }>;
  /** Changes since `token` (null: everything), a page at a time. */
  fetch(token: string | null): Promise<{ records: SyncRecord[]; token: string; more: boolean }>;
  /** Saves each record only if the server's copy still has the record's `tag`. */
  save(records: SyncRecord[]): Promise<SaveResult[]>;
}

/**
 * How a round ended. `unavailable`: iCloud needs the reader's attention in the Settings app.
 * `notSetUp`: the iCloud container or entitlement is wrong (an Apple Developer setup problem).
 * `failed`: CloudKit refused for another reason. `offline` is only for network trouble.
 */
export type SyncState = 'synced' | 'partial' | 'offline' | 'noAccount' | 'restricted' | 'unavailable' | 'accountChanged' | 'notSetUp' | 'failed';

export type SyncReport = {
  state: SyncState;
  pulled: number;
  pushed: number;
  /** Records still waiting: unpushed changes that failed, and fetched records not yet applied. */
  waiting: number;
  /** CloudKit's own words for the last thing it refused, when it refused something. */
  error?: string;
};
