// One round of sync: check the account, pull what changed elsewhere, push what changed here.
// SQLite stays the truth on every device; nothing here is needed for the app to work.
import { uid } from '../clean';
import { one, run, transaction, type Db } from '../db/driver';
import { clearState, getState, nextVersion, observe, setState, stampChanges } from './clock';
import { applyRecord, readRecord } from './records';
import { isNewer, resolve } from './resolve';
import type { Kind, SyncRecord, SyncReport, SyncState, Transport } from './types';

type Pending = { kind: Kind; id: string; deleted: number; changed_at: number | null };
type Meta = { version: number; device: string; deleted: number; tag: string | null };

const pending = (db: Db, kind: Kind, id: string) => one<Pending>(db, 'SELECT * FROM sync_outbox WHERE kind = ? AND id = ?', [kind, id]);
const metaOf = (db: Db, kind: Kind, id: string) => one<Meta>(db, 'SELECT version, device, deleted, tag FROM sync_meta WHERE kind = ? AND id = ?', [kind, id]);
const setMeta = (db: Db, r: SyncRecord, tag: string | null | undefined) =>
  run(
    db,
    `INSERT INTO sync_meta (kind, id, version, device, deleted, tag) VALUES (?,?,?,?,?,?)
     ON CONFLICT (kind, id) DO UPDATE SET version = excluded.version, device = excluded.device, deleted = excluded.deleted, tag = excluded.tag`,
    [r.kind, r.id, r.version, r.device, r.deleted ? 1 : 0, tag ?? null],
  );
const setTag = (db: Db, kind: Kind, id: string, tag: string | null | undefined) => run(db, 'UPDATE sync_meta SET tag = ? WHERE kind = ? AND id = ?', [tag ?? null, kind, id]);
/** Queue this record to go up again with a version later than anything seen. */
const requeue = (db: Db, kind: Kind, id: string, deleted: boolean, wall: number) =>
  run(
    db,
    `INSERT INTO sync_outbox (kind, id, deleted, changed_at) VALUES (?,?,?,?)
     ON CONFLICT (kind, id) DO UPDATE SET deleted = excluded.deleted, changed_at = excluded.changed_at`,
    [kind, id, deleted ? 1 : 0, nextVersion(db, wall)],
  );
const clearPending = (db: Db, kind: Kind, id: string) => run(db, 'DELETE FROM sync_outbox WHERE kind = ? AND id = ?', [kind, id]);
const remember = (db: Db, r: SyncRecord, tag: string | null | undefined) => {
  if (!one(db, 'SELECT 1 AS x FROM sync_meta WHERE kind = ? AND id = ?', [r.kind, r.id])) return setMeta(db, { ...r, version: 0, device: '' }, tag);
  setTag(db, r.kind, r.id, tag);
};

export const deviceId = (db: Db) => getState(db, 'device') ?? '';

type Blocked = { state: SyncState; error?: string };

/**
 * What a thrown error means for Settings. The native module codes CloudKit's failures; an
 * error with no code (a dropped connection in the fake, a timeout) counts as offline.
 */
export function blockedBy(e: unknown): Blocked {
  const code = typeof e === 'object' && e !== null ? (e as { code?: unknown }).code : undefined;
  const raw = e instanceof Error ? e.message : typeof e === 'string' ? e : '';
  // Expo wraps the reason as "Calling the 'fetch' function has failed\n→ Caused by: <reason>".
  const error = raw.split('Caused by:').pop()?.trim() || undefined;
  if (code === 'CLOUD_NO_ACCOUNT') return { state: 'noAccount', error };
  if (code === 'CLOUD_NOT_SET_UP') return { state: 'notSetUp', error };
  if (code === 'CLOUD_FAILED') return { state: 'failed', error };
  return { state: 'offline' };
}

/**
 * Get ready to sync: the device gets a lasting id, and the iCloud account is checked.
 * Returns null when ready, or the reason sync can't run. Nothing local is touched either way.
 */
export async function startSync(db: Db, transport: Transport, device?: string): Promise<Blocked | null> {
  if (!deviceId(db)) setState(db, 'device', device || uid('d'));
  let account;
  try {
    account = await transport.account();
  } catch (e) {
    return blockedBy(e);
  }
  if (account.status === 'noAccount') return { state: 'noAccount' };
  if (account.status === 'restricted') return { state: 'restricted' };
  if (account.status === 'temporarilyUnavailable') return { state: 'unavailable' };
  if (account.status !== 'available' || !account.user) return { state: 'offline' };
  const known = getState(db, 'account');
  // This library belongs to another iCloud account. Never mix it into this one silently.
  if (known && known !== account.user) return { state: 'accountChanged' };
  if (!known) setState(db, 'account', account.user);
  return null;
}

/** Take in one record from iCloud, weighing it against anything changed here. */
export function receive(db: Db, remote: SyncRecord, wall: number) {
  observe(db, remote.version);
  const me = deviceId(db);
  const mine = pending(db, remote.kind, remote.id);
  if (mine) {
    if (mine.changed_at === null) stampChanges(db, wall);
    const version = pending(db, remote.kind, remote.id)!.changed_at!;
    // Our own change coming back to us.
    if (remote.device === me && remote.version === version) {
      clearPending(db, remote.kind, remote.id);
      return setMeta(db, remote, remote.tag);
    }
    const local = readRecord(db, remote.kind, remote.id, version, me);
    const { winner, merged } = resolve(local, remote);
    if (winner === local) return remember(db, remote, remote.tag);
    install(db, winner, wall, remote.tag);
    if (merged) requeue(db, remote.kind, remote.id, false, wall);
    else clearPending(db, remote.kind, remote.id);
    return;
  }
  const known = metaOf(db, remote.kind, remote.id);
  if (known && !isNewer(remote, known)) return setTag(db, remote.kind, remote.id, remote.tag);
  // A session or note deleted here stays deleted, even against a later edit made elsewhere.
  if (known?.deleted && !remote.deleted && (remote.kind === 'session' || remote.kind === 'note')) {
    setTag(db, remote.kind, remote.id, remote.tag);
    return requeue(db, remote.kind, remote.id, true, wall);
  }
  install(db, remote, wall, remote.tag);
}

function install(db: Db, r: SyncRecord, wall: number, tag: string | null | undefined) {
  if (applyRecord(db, r) === 'kept') {
    remember(db, r, tag);
    return requeue(db, r.kind, r.id, false, wall);
  }
  setMeta(db, r, tag);
}

// Books before what belongs to them; deletions of books last.
const ORDER: Record<Kind, number> = { book: 0, setting: 1, hidden: 1, session: 2, note: 3 };
const rank = (r: SyncRecord) => (r.deleted ? (r.kind === 'book' ? 9 : 5) : ORDER[r.kind]);

/** Apply what it can; park the rest in the inbox to try again. Returns how many applied. */
export function receiveAll(db: Db, records: SyncRecord[], wall: number): number {
  let applied = 0;
  const parked = db.getAllSync<{ record: string }>('SELECT record FROM sync_inbox', []).map((r) => JSON.parse(r.record) as SyncRecord);
  const latest = new Map<string, SyncRecord>();
  for (const r of [...parked, ...records]) {
    const key = `${r.kind}:${r.id}`;
    const seen = latest.get(key);
    if (!seen || isNewer(r, seen)) latest.set(key, r);
  }
  for (const r of [...latest.values()].sort((a, b) => rank(a) - rank(b))) {
    try {
      receive(db, r, wall);
      run(db, 'DELETE FROM sync_inbox WHERE kind = ? AND id = ?', [r.kind, r.id]);
      applied++;
    } catch (e) {
      run(db, 'INSERT INTO sync_inbox (kind, id, record, error) VALUES (?,?,?,?) ON CONFLICT (kind, id) DO UPDATE SET record = excluded.record, error = excluded.error', [
        r.kind,
        r.id,
        JSON.stringify(r),
        e instanceof Error ? e.message : String(e),
      ]);
    }
  }
  return applied;
}

/** Everything that changed elsewhere since the last pull. */
export async function pullChanges(db: Db, transport: Transport, wall: number): Promise<number> {
  let pulled = 0;
  let more = true;
  while (more) {
    const page = await transport.fetch(getState(db, 'token') ?? null);
    pulled += receiveAll(db, page.records, wall);
    setState(db, 'token', page.token);
    more = page.more;
  }
  // Parked records may apply now that the rest of this pull has arrived.
  if (one(db, 'SELECT 1 AS x FROM sync_inbox LIMIT 1')) pulled += receiveAll(db, [], wall);
  return pulled;
}

/** Send what changed here. A record the server has moved on from is resolved and sent again. */
export async function pushChanges(db: Db, transport: Transport, wall: number, rounds = 3): Promise<{ pushed: number; failed: number; error?: string }> {
  stampChanges(db, wall);
  let pushed = 0;
  let failed = 0;
  let error: string | undefined;
  for (let round = 0; round < rounds; round++) {
    const rows = db.getAllSync<Pending>('SELECT * FROM sync_outbox WHERE changed_at IS NOT NULL ORDER BY kind, id', []);
    if (!rows.length) break;
    const me = deviceId(db);
    const records = rows.map((p) => ({ ...readRecord(db, p.kind, p.id, p.changed_at!, me), tag: metaOf(db, p.kind, p.id)?.tag ?? null }));
    const results = await transport.save(records);
    failed = 0;
    error = undefined;
    let retry = false;
    for (const res of results) {
      const sent = records.find((r) => r.kind === res.kind && r.id === res.id)!;
      if (res.ok) {
        // Changed again while in flight: keep it queued.
        if (pending(db, sent.kind, sent.id)?.changed_at === sent.version) clearPending(db, sent.kind, sent.id);
        setMeta(db, sent, res.tag);
        pushed++;
      } else if ('conflict' in res) {
        receive(db, res.conflict, wall);
        retry ||= !!pending(db, sent.kind, sent.id);
      } else {
        failed++;
        error ??= res.error;
      }
    }
    if (!retry) break;
  }
  return { pushed, failed, error };
}

const waiting = (db: Db) =>
  one<{ n: number }>(db, 'SELECT (SELECT COUNT(*) FROM sync_outbox) + (SELECT COUNT(*) FROM sync_inbox) AS n')!.n;

const TRACKED: [Kind, string][] = [
  ['book', 'SELECT id FROM books'],
  ['session', 'SELECT id FROM sessions'],
  ['note', 'SELECT id FROM notes'],
  ['hidden', 'SELECT work AS id FROM hidden'],
  ['setting', "SELECT key AS id FROM settings WHERE key != 'seeded'"],
];

/**
 * iCloud no longer has this library (its data was reset, or the zone deleted). Send all of it
 * again, each row at the version it last had, so devices doing the same still agree on which
 * edit won. Changes not yet sent keep their own versions.
 */
export function resetSync(db: Db) {
  transaction(db, () => {
    clearState(db, 'token');
    run(db, 'UPDATE sync_meta SET tag = NULL');
    const queue = (kind: Kind, id: string, deleted: number) =>
      run(
        db,
        `INSERT INTO sync_outbox (kind, id, deleted, changed_at)
         VALUES (?, ?, ?, COALESCE((SELECT version FROM sync_meta WHERE kind = ? AND id = ?), 0))
         ON CONFLICT (kind, id) DO NOTHING`,
        [kind, id, deleted, kind, id],
      );
    for (const [kind, sql] of TRACKED) for (const { id } of db.getAllSync<{ id: string }>(sql, [])) queue(kind, id, 0);
    for (const t of db.getAllSync<{ kind: Kind; id: string }>('SELECT kind, id FROM sync_meta WHERE deleted = 1', [])) queue(t.kind, t.id, 1);
  });
}

/** Thrown by a transport when iCloud has lost the zone this device was syncing with. */
export const ZONE_RESET = 'ZONE_RESET';
const isZoneReset = (e: unknown) => typeof e === 'object' && e !== null && (e as { code?: unknown }).code === ZONE_RESET;

/** One full round. Never throws: a network failure leaves everything queued for next time. */
export async function syncOnce(db: Db, transport: Transport, wall: number, device?: string): Promise<SyncReport> {
  const report: SyncReport = { state: 'synced', pulled: 0, pushed: 0, waiting: 0 };
  const blocked = await startSync(db, transport, device);
  stampChanges(db, wall);
  if (blocked) return { ...report, ...blocked, waiting: waiting(db) };
  for (let attempt = 0; ; attempt++) {
    try {
      report.pulled += await pullChanges(db, transport, wall);
      const out = await pushChanges(db, transport, wall);
      report.pushed = out.pushed;
      if (out.error) report.error = out.error;
      break;
    } catch (e) {
      if (attempt === 0 && isZoneReset(e)) {
        resetSync(db);
        continue;
      }
      return { ...report, ...blockedBy(e), waiting: waiting(db) };
    }
  }
  report.waiting = waiting(db);
  if (report.waiting) report.state = 'partial';
  setState(db, 'synced_at', String(wall));
  return report;
}
