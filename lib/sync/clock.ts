// Versions come from a hybrid clock: the device's wall clock, but never behind anything this
// device has already seen. An edit made after seeing another device's change always beats
// it, however wrong either device's clock is.
import { one, run, type Db } from '../db/driver';

export const getState = (db: Db, key: string) => one<{ value: string }>(db, 'SELECT value FROM sync_state WHERE key = ?', [key])?.value;
export const setState = (db: Db, key: string, value: string) =>
  run(db, 'INSERT INTO sync_state (key, value) VALUES (?, ?) ON CONFLICT (key) DO UPDATE SET value = excluded.value', [key, value]);
export const clearState = (db: Db, key: string) => run(db, 'DELETE FROM sync_state WHERE key = ?', [key]);

const last = (db: Db) => Number(getState(db, 'clock') ?? 0);

/** A version later than the wall clock's reading and than every version seen so far. */
export function nextVersion(db: Db, wall: number): number {
  const v = Math.max(Math.floor(wall), last(db) + 1);
  setState(db, 'clock', String(v));
  return v;
}

/** Remember a version from elsewhere, so the next local edit comes after it. */
export function observe(db: Db, version: number) {
  if (Number.isFinite(version) && version > last(db)) setState(db, 'clock', String(Math.floor(version)));
}

/** Give every change written since the last stamp its version. */
export function stampChanges(db: Db, wall: number) {
  if (!one(db, 'SELECT 1 AS x FROM sync_outbox WHERE changed_at IS NULL LIMIT 1')) return;
  run(db, 'UPDATE sync_outbox SET changed_at = ? WHERE changed_at IS NULL', [nextVersion(db, wall)]);
}
