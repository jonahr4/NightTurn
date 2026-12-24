// Records as they cross to the native iCloud module: fields travel as JSON text, so the Swift
// side never needs to know the schema. Anything malformed coming back is dropped, not applied.
import { KINDS, type AccountStatus, type Kind, type SaveResult, type SyncRecord, type Transport } from './types';

export type Wire = { kind: string; id: string; version: number; device: string; deleted: boolean; fields?: string | null; tag?: string | null };
export type WireOutcome = { kind: string; id: string; ok: boolean; tag?: string | null; conflict?: Wire | null; error?: string | null };

export interface NativeSync {
  account(): Promise<{ status: string; user?: string | null }>;
  fetch(token: string | null): Promise<{ records: Wire[]; token: string; more: boolean }>;
  save(records: Wire[]): Promise<WireOutcome[]>;
}

const STATUSES: AccountStatus[] = ['available', 'noAccount', 'restricted', 'temporarilyUnavailable', 'couldNotDetermine'];
const isKind = (k: string): k is Kind => (KINDS as string[]).includes(k);

export function toWire(r: SyncRecord): Wire {
  return { kind: r.kind, id: r.id, version: r.version, device: r.device, deleted: r.deleted, fields: r.deleted ? null : JSON.stringify(r.fields ?? {}), tag: r.tag ?? null };
}

export function fromWire(w: Wire): SyncRecord | null {
  if (!w || !isKind(w.kind) || typeof w.id !== 'string' || !w.id || !Number.isFinite(w.version)) return null;
  const r: SyncRecord = { kind: w.kind, id: w.id, version: w.version, device: String(w.device ?? ''), deleted: !!w.deleted, tag: w.tag ?? null };
  if (r.deleted) return r;
  try {
    const fields = JSON.parse(w.fields ?? '');
    if (!fields || typeof fields !== 'object' || Array.isArray(fields)) return null;
    return { ...r, fields };
  } catch {
    return null;
  }
}

function fromOutcome(o: WireOutcome, sent: Map<string, SyncRecord>): SaveResult | null {
  const r = sent.get(`${o.kind}:${o.id}`);
  if (!r) return null;
  if (o.ok && o.tag) return { kind: r.kind, id: r.id, ok: true, tag: o.tag };
  const conflict = o.conflict ? fromWire(o.conflict) : null;
  if (conflict) return { kind: r.kind, id: r.id, ok: false, conflict };
  return { kind: r.kind, id: r.id, ok: false, error: o.error || 'iCloud refused the record' };
}

/** The engine's transport, over the native module. */
export function wireTransport(native: NativeSync): Transport {
  return {
    async account() {
      const a = await native.account();
      const status = STATUSES.includes(a.status as AccountStatus) ? (a.status as AccountStatus) : 'couldNotDetermine';
      return { status, user: a.user ?? undefined };
    },
    async fetch(token) {
      const page = await native.fetch(token);
      return { records: page.records.map(fromWire).filter((r): r is SyncRecord => !!r), token: page.token, more: page.more };
    },
    async save(records) {
      const sent = new Map(records.map((r) => [`${r.kind}:${r.id}`, r]));
      const out = await native.save(records.map(toWire));
      return out.map((o) => fromOutcome(o, sent)).filter((o): o is SaveResult => !!o);
    },
  };
}
