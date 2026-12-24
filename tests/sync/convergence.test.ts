// Several devices, one library: after syncing they agree, and nothing read is lost.
import { describe, expect, test } from '@jest/globals';
import { importLibrary } from '../../lib/db/import';
import { readLibrary } from '../../lib/db/read';
import * as W from '../../lib/db/write';
import { totals } from '../../lib/stats';
import { stampChanges } from '../../lib/sync/clock';
import { overlaps } from '../../lib/sync/overlaps';
import { device, FakeCloud, settle, snapshot } from '../helpers/cloud';
import { seed } from '../sqlite';

const T = Date.parse('2026-12-09T03:00:00Z');
const MIN = 60_000;
const HOUR = 60 * MIN;
type Dev = ReturnType<typeof device>;
const b1 = (d: Dev) => readLibrary(d.db).books.find((b) => b.id === 'b1')!;
const read = (d: Dev, id: string, start: number, end: number, at: string, seconds = (end - start) * 60) =>
  W.logSession(d.db, { id, book_id: 'b1', at, start_page: start, end_page: end, seconds });
/** Stamp local edits at the device's own clock, as the app does right after each write. */
const edit = (d: Dev, clock: number, f: () => void) => {
  f();
  stampChanges(d.db, clock);
};

async function phoneAndIpad() {
  const cloud = new FakeCloud();
  const phone = device(cloud, 'phone');
  const ipad = device(cloud, 'ipad');
  importLibrary(phone.db, seed());
  await settle([phone, ipad], T);
  return { cloud, phone, ipad };
}

describe('multi-device convergence', () => {
  test('a session logged on the phone shows up on the iPad, bookmark and all', async () => {
    const { phone, ipad } = await phoneAndIpad();
    edit(phone, T + HOUR, () => read(phone, 'dec9', 286, 316, '2026-12-09T04:00:00Z'));
    await settle([phone, ipad], T + HOUR);
    expect(b1(ipad).current_page).toBe(316);
    expect(snapshot(ipad.db)).toEqual(snapshot(phone.db));
  });

  test('phone one night, iPad the next: both sessions, once each, in order', async () => {
    const { phone, ipad } = await phoneAndIpad();
    edit(phone, T + HOUR, () => read(phone, 'mon', 286, 316, '2026-12-09T04:00:00Z'));
    await settle([phone, ipad], T + HOUR);
    edit(ipad, T + 25 * HOUR, () => read(ipad, 'tue', 316, 340, '2026-12-10T04:00:00Z'));
    await settle([phone, ipad], T + 25 * HOUR);
    for (const d of [phone, ipad]) {
      expect(readLibrary(d.db).sessions.map((s) => s.id).slice(-2)).toEqual(['mon', 'tue']);
      expect(b1(d).current_page).toBe(340);
      expect(totals(readLibrary(d.db).sessions).pages).toBe(75 + 30 + 24);
    }
  });

  test('three devices editing different things all end up the same', async () => {
    const { cloud, phone, ipad } = await phoneAndIpad();
    const mac = device(cloud, 'mac');
    await settle([phone, ipad, mac], T);
    edit(phone, T + MIN, () => read(phone, 'p1', 286, 296, '2026-12-09T03:01:00Z'));
    edit(ipad, T + 2 * MIN, () => W.updateBook(ipad.db, 'b2', { rating: 4 }));
    edit(mac, T + 3 * MIN, () => W.addNote(mac.db, { id: 'n1', book_id: 'b3', kind: 'quote', text: 'Break the chains.', page: 1, at: '2026-12-09T03:03:00Z' }));
    await settle([phone, ipad, mac], T + 4 * MIN);
    const want = snapshot(phone.db);
    expect(snapshot(ipad.db)).toEqual(want);
    expect(snapshot(mac.db)).toEqual(want);
    expect(want.notes).toHaveLength(1);
    expect(want.books.find((b) => b.id === 'b2')!.rating).toBe(4);
  });

  test('the same book edited on both: the later edit wins everywhere', async () => {
    const { phone, ipad } = await phoneAndIpad();
    edit(phone, T + MIN, () => W.updateBook(phone.db, 'b2', { rating: 2 }));
    edit(ipad, T + 2 * MIN, () => W.updateBook(ipad.db, 'b2', { rating: 5 }));
    await settle([phone, ipad], T + 3 * MIN);
    for (const d of [phone, ipad]) expect(readLibrary(d.db).books.find((b) => b.id === 'b2')!.rating).toBe(5);
  });

  test('a book with pre-app history arrives on every device intact', async () => {
    const { phone, ipad } = await phoneAndIpad();
    const history = { started: '2020-03-01', finished: '2020-03-09', days: 8, score: 9.5, rescore: 8 };
    edit(phone, T + MIN, () => W.addBook(phone.db, { id: 'old', title: 'Read in 2020', shelf: 'read', finished: '2020-03-09', meta: { history } }));
    await settle([phone, ipad], T + MIN);
    expect(readLibrary(ipad.db).books.find((b) => b.id === 'old')!.meta).toEqual({ history });
  });
});

describe('offline then reconnect', () => {
  test('the phone reads offline; once back, the iPad gets it', async () => {
    const { phone, ipad } = await phoneAndIpad();
    phone.link.online = false;
    edit(phone, T + HOUR, () => read(phone, 'off', 286, 300, '2026-12-09T04:00:00Z'));
    expect((await phone.sync(T + HOUR)).state).toBe('offline');
    await ipad.sync(T + HOUR);
    expect(b1(ipad).current_page).toBe(286);
    phone.link.online = true;
    await settle([phone, ipad], T + 2 * HOUR);
    expect(b1(ipad).current_page).toBe(300);
    expect(snapshot(ipad.db)).toEqual(snapshot(phone.db));
  });

  test('the case from the brief: both read the same pages, neither heard from the other', async () => {
    const { phone, ipad } = await phoneAndIpad();
    phone.link.online = false;
    ipad.link.online = false;
    edit(phone, T + HOUR, () => read(phone, 'phone-night', 286, 316, '2026-12-09T04:00:00Z'));
    edit(ipad, T + HOUR + MIN, () => read(ipad, 'ipad-night', 286, 316, '2026-12-09T04:01:00Z'));
    phone.link.online = ipad.link.online = true;
    await settle([phone, ipad], T + 2 * HOUR);
    // Both sessions survive, and the overlap is flagged rather than quietly counted twice.
    for (const d of [phone, ipad]) {
      const lib = readLibrary(d.db);
      expect(lib.sessions.map((s) => s.id)).toEqual(expect.arrayContaining(['phone-night', 'ipad-night']));
      expect(overlaps(lib.sessions)).toEqual([expect.objectContaining({ book_id: 'b1', pages: 30 })]);
      expect(b1(d).current_page).toBe(316);
    }
    expect(snapshot(ipad.db)).toEqual(snapshot(phone.db));
  });

  test('progress made offline is not undone by a later edit elsewhere', async () => {
    const { phone, ipad } = await phoneAndIpad();
    phone.link.online = false;
    edit(phone, T + HOUR, () => read(phone, 'off', 286, 330, '2026-12-09T04:00:00Z'));
    edit(ipad, T + 2 * HOUR, () => W.updateBook(ipad.db, 'b1', { rating: 5, target_date: '2026-12-20' }));
    await ipad.sync(T + 2 * HOUR);
    phone.link.online = true;
    await settle([phone, ipad], T + 3 * HOUR);
    for (const d of [phone, ipad]) expect(b1(d)).toMatchObject({ current_page: 330, rating: 5, target_date: '2026-12-20' });
  });

  test('a session deleted on one device stays deleted after the other reconnects', async () => {
    const { phone, ipad } = await phoneAndIpad();
    edit(phone, T + MIN, () => read(phone, 'oops', 286, 296, '2026-12-09T03:01:00Z'));
    await settle([phone, ipad], T + MIN);
    ipad.link.online = false;
    edit(phone, T + 2 * MIN, () => W.deleteSession(phone.db, 'oops'));
    await phone.sync(T + 2 * MIN);
    // The iPad, offline, edits the same session afterwards.
    edit(ipad, T + 3 * MIN, () => W.editSession(ipad.db, 'oops', { start_page: 286, end_page: 296, seconds: 900 }));
    ipad.link.online = true;
    await settle([phone, ipad], T + 4 * MIN);
    for (const d of [phone, ipad]) expect(readLibrary(d.db).sessions.map((s) => s.id)).not.toContain('oops');
  });

  test('a book deleted on one device while read on the other is kept, with the reading', async () => {
    const { phone, ipad } = await phoneAndIpad();
    ipad.link.online = false;
    edit(phone, T + MIN, () => W.deleteBook(phone.db, 'b2'));
    await phone.sync(T + MIN);
    edit(ipad, T + 2 * MIN, () => W.logSession(ipad.db, { id: 'sf', book_id: 'b2', at: '2026-12-09T03:02:00Z', start_page: 0, end_page: 20, seconds: 1200 }));
    ipad.link.online = true;
    await settle([phone, ipad], T + 3 * MIN);
    for (const d of [phone, ipad]) {
      expect(readLibrary(d.db).books.map((b) => b.id)).toContain('b2');
      expect(readLibrary(d.db).sessions.map((s) => s.id)).toContain('sf');
    }
    expect(snapshot(ipad.db)).toEqual(snapshot(phone.db));
  });
});

describe('duplicate records across devices', () => {
  test('two devices that both start from the same library end with one copy of it', async () => {
    const cloud = new FakeCloud();
    const phone = device(cloud, 'phone');
    const ipad = device(cloud, 'ipad');
    importLibrary(phone.db, seed());
    importLibrary(ipad.db, seed());
    await settle([phone, ipad], T);
    for (const d of [phone, ipad]) {
      const lib = readLibrary(d.db);
      expect(lib.books).toHaveLength(3);
      expect(lib.sessions).toHaveLength(4);
      expect(totals(lib.sessions)).toEqual({ pages: 75, seconds: 5091, sessions: 4 });
    }
    expect(snapshot(ipad.db)).toEqual(snapshot(phone.db));
  });

  test('importing the same backup on both devices adds nothing twice', async () => {
    const { phone, ipad } = await phoneAndIpad();
    const backup = seed();
    backup.laps.push({ id: 'dec6', date: '2026-12-06', at: '2026-12-07T03:00:00Z', book_id: 'b1', pages: 4, start_page: 286, end_page: 290, seconds: 300 });
    backup.books[0].current_page = 290;
    edit(phone, T + MIN, () => importLibrary(phone.db, backup));
    edit(ipad, T + MIN, () => importLibrary(ipad.db, backup));
    await settle([phone, ipad], T + 2 * MIN);
    for (const d of [phone, ipad]) expect(readLibrary(d.db).sessions.filter((s) => s.id === 'dec6')).toHaveLength(1);
    expect(snapshot(ipad.db)).toEqual(snapshot(phone.db));
  });

  test('the same book added separately on each device is kept twice, never merged blindly', async () => {
    const { phone, ipad } = await phoneAndIpad();
    edit(phone, T + MIN, () => W.addBook(phone.db, { id: 'from-phone', title: 'Morning Star', author: 'Pierce Brown' }));
    edit(ipad, T + MIN, () => W.addBook(ipad.db, { id: 'from-ipad', title: 'Morning Star', author: 'Pierce Brown' }));
    await settle([phone, ipad], T + 2 * MIN);
    for (const d of [phone, ipad]) expect(readLibrary(d.db).books.filter((b) => b.title === 'Morning Star')).toHaveLength(2);
  });
});

describe('clock skew between devices', () => {
  test('an edit made after seeing another device wins, even on a clock an hour slow', async () => {
    const { phone, ipad } = await phoneAndIpad();
    edit(phone, T + 10 * MIN, () => W.updateBook(phone.db, 'b2', { rating: 2 }));
    await settle([phone, ipad], T + 10 * MIN);
    // The iPad's clock runs an hour behind; it changes its mind after seeing the phone's edit.
    edit(ipad, T + 15 * MIN - HOUR, () => W.updateBook(ipad.db, 'b2', { rating: 4 }));
    await settle([phone, ipad], T + 15 * MIN - HOUR);
    for (const d of [phone, ipad]) expect(readLibrary(d.db).books.find((b) => b.id === 'b2')!.rating).toBe(4);
  });

  test('a device with a clock years ahead cannot make its edits permanent', async () => {
    const { phone, ipad } = await phoneAndIpad();
    const broken = Date.parse('2099-01-01T00:00:00Z');
    edit(ipad, broken, () => W.updateBook(ipad.db, 'b2', { rating: 1 }));
    await settle([phone, ipad], T);
    edit(phone, T + MIN, () => W.updateBook(phone.db, 'b2', { rating: 5 }));
    await settle([phone, ipad], T + MIN);
    for (const d of [phone, ipad]) expect(readLibrary(d.db).books.find((b) => b.id === 'b2')!.rating).toBe(5);
  });

  test('truly simultaneous edits on skewed clocks still agree', async () => {
    const { phone, ipad } = await phoneAndIpad();
    edit(phone, T + 5 * MIN, () => W.updateBook(phone.db, 'b3', { target_date: '2027-01-01' }));
    edit(ipad, T - 5 * MIN, () => W.updateBook(ipad.db, 'b3', { target_date: '2027-02-01' }));
    await settle([phone, ipad], T + 6 * MIN);
    expect(snapshot(ipad.db)).toEqual(snapshot(phone.db));
  });

  test('identical clocks: the tie is broken the same way on both', async () => {
    const { phone, ipad } = await phoneAndIpad();
    edit(phone, T + MIN, () => W.updateBook(phone.db, 'b3', { rating: 3 }));
    edit(ipad, T + MIN, () => W.updateBook(ipad.db, 'b3', { rating: 4 }));
    await settle([phone, ipad], T + 2 * MIN);
    // "phone" sorts after "ipad", so the phone's edit stands on both.
    for (const d of [phone, ipad]) expect(readLibrary(d.db).books.find((b) => b.id === 'b3')!.rating).toBe(3);
  });

  test('a book removed from the shelf with its reading goes on the other device too', async () => {
    const { phone, ipad } = await phoneAndIpad();
    edit(phone, T + MIN, () => W.removeBook(phone.db, 'b1'));
    await settle([phone, ipad], T + 2 * MIN);
    for (const d of [phone, ipad]) {
      expect(readLibrary(d.db).books.map((b) => b.id)).not.toContain('b1');
      expect(readLibrary(d.db).sessions.filter((s) => s.book_id === 'b1')).toEqual([]);
    }
    expect(snapshot(ipad.db)).toEqual(snapshot(phone.db));
  });
});
