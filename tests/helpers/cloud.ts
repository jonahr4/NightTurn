// A stand-in for the CloudKit private database, and devices that sync through it.
// It keeps what matters for the engine: change tokens, paged fetches, and saves that are
// refused when the server's copy has moved on (CloudKit's "server record changed").
import { readLibrary } from '../../lib/db/read';
import { syncOnce } from '../../lib/sync/engine';
import type { AccountStatus, SaveResult, SyncRecord, Transport } from '../../lib/sync/types';
import { memoryDb } from '../sqlite';

type Stored = SyncRecord & { tag: string; seq: number };

export class FakeCloud {
  records = new Map<string, Stored>();
  seq = 0;
  pageSize = 1000;
  calls = { account: 0, fetch: 0, save: 0 };

  connect(user = 'user-1') {
    const link = { online: true, status: 'available' as AccountStatus, user, failSave: new Set<string>(), failFetchAfter: Infinity };
    const cloud = this;
    const transport: Transport = {
      async account() {
        cloud.calls.account++;
        if (!link.online) throw new Error('offline');
        return { status: link.status, user: link.status === 'available' ? link.user : undefined };
      },
      async fetch(token) {
        cloud.calls.fetch++;
        if (!link.online) throw new Error('offline');
        if (link.failFetchAfter-- <= 0) throw new Error('connection lost');
        const since = Number(token ?? 0);
        const changed = [...cloud.records.values()].filter((r) => r.seq > since).sort((a, b) => a.seq - b.seq);
        const page = changed.slice(0, cloud.pageSize);
        const last = page.length ? page[page.length - 1].seq : since;
        return { records: page.map(({ seq, ...r }) => structuredClone(r)), token: String(last), more: changed.length > page.length };
      },
      async save(records) {
        cloud.calls.save++;
        if (!link.online) throw new Error('offline');
        return records.map((r): SaveResult => {
          const key = `${r.kind}:${r.id}`;
          if (link.failSave.has(key)) return { kind: r.kind, id: r.id, ok: false, error: 'zone busy' };
          const current = cloud.records.get(key);
          if (current && current.tag !== r.tag) {
            const { seq, ...server } = current;
            return { kind: r.kind, id: r.id, ok: false, conflict: structuredClone(server) };
          }
          const seq = ++cloud.seq;
          const tag = `t${seq}`;
          cloud.records.set(key, { ...structuredClone(r), tag, seq });
          return { kind: r.kind, id: r.id, ok: true, tag };
        });
      },
    };
    return { transport, link };
  }
}

/** A device with its own database, syncing through `cloud`. */
export function device(cloud: FakeCloud, name: string, user = 'user-1') {
  const db = memoryDb();
  const { transport, link } = cloud.connect(user);
  return { name, db, transport, link, sync: (wall: number) => syncOnce(db, transport, wall, name) };
}

/** The library with row order normalised, so two devices can be compared. */
export const snapshot = (db: Parameters<typeof readLibrary>[0]) => {
  const lib = readLibrary(db);
  return { ...lib, books: [...lib.books].sort((a, b) => a.id.localeCompare(b.id)), hidden: [...lib.hidden].sort() };
};

/** Sync every device, in turn, until a full pass changes nothing. */
export async function settle(devices: { sync: (wall: number) => Promise<unknown> }[], wall: number, passes = 4) {
  for (let i = 0; i < passes; i++) for (const d of devices) await d.sync(wall + i);
}
