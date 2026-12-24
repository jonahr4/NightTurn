// Records crossing to the native iCloud module and back: fields as JSON text, nothing
// malformed applied, and a full two-device sync working through that encoding.
import { describe, expect, test } from '@jest/globals';
import { importLibrary } from '../../lib/db/import';
import * as W from '../../lib/db/write';
import { stampChanges } from '../../lib/sync/clock';
import { syncOnce } from '../../lib/sync/engine';
import type { SyncRecord, Transport } from '../../lib/sync/types';
import { fromWire, toWire, wireTransport, type NativeSync, type Wire } from '../../lib/sync/wire';
import { FakeCloud, settle, snapshot } from '../helpers/cloud';
import { memoryDb, seed } from '../sqlite';

const T = Date.parse('2026-12-09T03:00:00Z');
const book: SyncRecord = { kind: 'book', id: 'b1', version: 1765249200000, device: 'phone', deleted: false, fields: { title: 'Red Rising', meta: '{"history":{"score":9}}' }, tag: 'abc' };

/** What the Swift module does, over the fake cloud: it only ever sees wire records. */
function nativeOver(t: Transport): NativeSync {
  const back = (w: Wire) => fromWire(JSON.parse(JSON.stringify(w)))!;
  return {
    account: async () => {
      const a = await t.account();
      return { status: a.status, user: a.user ?? null };
    },
    fetch: async (token) => {
      const page = await t.fetch(token);
      return { ...page, records: page.records.map(toWire) };
    },
    save: async (records) =>
      (await t.save(records.map(back))).map((r) => ({
        kind: r.kind,
        id: r.id,
        ok: r.ok,
        tag: r.ok ? r.tag : null,
        conflict: !r.ok && 'conflict' in r ? toWire(r.conflict) : null,
        error: !r.ok && 'error' in r ? r.error : null,
      })),
  };
}

describe('wire records', () => {
  test('a record survives the trip unchanged', () => {
    expect(fromWire(toWire(book))).toEqual(book);
  });

  test('a deletion travels without fields', () => {
    const gone: SyncRecord = { kind: 'session', id: 's1', version: 5, device: 'ipad', deleted: true, tag: null };
    expect(toWire(gone).fields).toBeNull();
    expect(fromWire(toWire(gone))).toEqual(gone);
  });

  test('an unknown kind, missing id, bad version or broken JSON is dropped', () => {
    const w = toWire(book);
    expect(fromWire({ ...w, kind: 'shelf' })).toBeNull();
    expect(fromWire({ ...w, id: '' })).toBeNull();
    expect(fromWire({ ...w, version: Number.NaN })).toBeNull();
    expect(fromWire({ ...w, fields: '{not json' })).toBeNull();
    expect(fromWire({ ...w, fields: '[1,2]' })).toBeNull();
    expect(fromWire({ ...w, fields: null })).toBeNull();
  });
});

describe('wire transport', () => {
  test('an unexpected account status reads as could not determine (try again later)', async () => {
    const t = wireTransport({ account: async () => ({ status: 'somethingNew' }), fetch: async () => ({ records: [], token: '', more: false }), save: async () => [] });
    await expect(t.account()).resolves.toEqual({ status: 'couldNotDetermine', user: undefined });
  });

  test('temporarily unavailable comes through as itself, not as offline', async () => {
    const t = wireTransport({ account: async () => ({ status: 'temporarilyUnavailable' }), fetch: async () => ({ records: [], token: '', more: false }), save: async () => [] });
    await expect(t.account()).resolves.toEqual({ status: 'temporarilyUnavailable', user: undefined });
  });

  test('a malformed record in a page is skipped, the rest arrive', async () => {
    const good = toWire(book);
    const t = wireTransport({
      account: async () => ({ status: 'available', user: 'u' }),
      fetch: async () => ({ records: [good, { ...good, id: 'b2', fields: '{' }], token: 'x', more: false }),
      save: async () => [],
    });
    const page = await t.fetch(null);
    expect(page.records.map((r) => r.id)).toEqual(['b1']);
  });

  test('an outcome with no tag or conflict counts as an error, never as saved', async () => {
    const t = wireTransport({
      account: async () => ({ status: 'available', user: 'u' }),
      fetch: async () => ({ records: [], token: '', more: false }),
      save: async (rs) => rs.map((r) => ({ kind: r.kind, id: r.id, ok: true, tag: null })),
    });
    const [res] = await t.save([book]);
    expect(res.ok).toBe(false);
    expect('error' in res && res.error).toBeTruthy();
  });

  test('two devices converge with every record going through the wire', async () => {
    const cloud = new FakeCloud();
    const make = (name: string) => {
      const db = memoryDb();
      const transport = wireTransport(nativeOver(cloud.connect().transport));
      return { db, sync: (wall: number) => syncOnce(db, transport, wall, name) };
    };
    const phone = make('phone');
    const ipad = make('ipad');
    importLibrary(phone.db, seed());
    await settle([phone, ipad], T);
    W.logSession(ipad.db, { id: 'wire1', book_id: 'b1', at: '2026-12-09T04:00:00Z', start_page: 286, end_page: 300, seconds: 840 });
    W.updateBook(phone.db, 'b2', { title: 'Small Fry.' });
    stampChanges(ipad.db, T + 1000);
    stampChanges(phone.db, T + 1000);
    await settle([phone, ipad], T + 2000);
    expect(snapshot(ipad.db)).toEqual(snapshot(phone.db));
    expect(snapshot(phone.db).books.find((b) => b.id === 'b1')!.current_page).toBe(300);
  });
});
