// Settings subpages: defaults, persistence, the lap default, the optional benchmark, fonts,
// keep-awake, and that all of it survives export, import and sync.
import { describe, expect, jest, test } from '@jest/globals';
import { exportLibrary, importLibrary } from '../lib/db/import';
import { readLibrary, readSettings } from '../lib/db/read';
import * as W from '../lib/db/write';
import { cloudBuildOf, type CloudBuild } from '../lib/sync/build';
import { agoLine, libraryPlace, syncView } from '../lib/syncStatus';
import { benchmarkFigures, benchmarkOf, benchmarkOff, booksByYear, comeback } from '../lib/trends';
import { DEFAULT_SETTINGS, FONT_NAMES, lapChoices } from '../lib/types';
import { device, FakeCloud, settle } from './helpers/cloud';
import { memoryDb, seed } from './sqlite';
import { contrast, INK } from '../theme/custom';
import { palettes } from '../theme/tokens';

jest.mock('../lib/store', () => ({ useStore: () => undefined }));
// eslint-disable-next-line import/first
import { facesFor, FACES } from '../theme/fonts';

const file = (settings: object) => ({ books: [], laps: [], notes: [], settings } as never);

describe('defaults', () => {
  test('a new library: ten pages a lap, classic font, screen stays on, no past year compared', () => {
    const s = readSettings(memoryDb());
    expect(s).toMatchObject({ lap_pages: 10, theme: 'night' });
    expect(s.font).toBeUndefined();
    expect(s.awake).toBeUndefined();
    expect(s.live_activity).toBeUndefined();
    expect(benchmarkOff({ settings: s })).toBe(true);
    expect(benchmarkOf({ settings: s }).books).toBe(0);
    expect(booksByYear({ books: [], sessions: [], notes: [], hidden: [], settings: s }, '2026-12-08').map((y) => y.year)).toEqual(['2026']);
    expect(DEFAULT_SETTINGS.font).toBeUndefined();
  });
});

describe('default lap size', () => {
  test('a custom size persists and lapChoices offers it beside the presets', () => {
    const db = memoryDb();
    W.setLapPages(db, 15);
    expect(readSettings(db).lap_pages).toBe(15);
    expect(lapChoices(15)).toEqual([5, 10, 15, 20]);
    expect(lapChoices(10)).toEqual([5, 10, 20]);
    expect(lapChoices(40)).toEqual([5, 10, 20, 40]);
  });

  test('a stored size outside 1 to 100 reads back as the default', () => {
    const db = memoryDb();
    db.runSync("INSERT INTO settings (key, value) VALUES ('lap_pages', '500')", []);
    expect(readSettings(db).lap_pages).toBe(10);
  });
});

describe('benchmark off', () => {
  test('off hides the comparison but keeps the figures; on brings it back', () => {
    const db = memoryDb();
    W.setBenchmark(db, 2019, 40);
    W.setBenchmarkOn(db, false);
    const lib = readLibrary(db);
    expect(benchmarkOff(lib)).toBe(true);
    expect(benchmarkOf(lib)).toEqual({ year: 2019, books: 0 });
    expect(benchmarkFigures(lib)).toEqual({ year: 2019, books: 40 });
    expect(comeback(lib, '2026-12-08').pagesNight).toBe(0);
    expect(booksByYear(lib, '2026-12-08').some((y) => y.year === '2019')).toBe(false);
    W.setBenchmarkOn(db, true);
    const back = readLibrary(db);
    expect(benchmarkOff(back)).toBe(false);
    expect(benchmarkOf(back)).toEqual({ year: 2019, books: 40 });
  });

  test('never set: the switch invents no figures either way, and last year is only a suggestion', () => {
    const db = memoryDb();
    W.setBenchmarkOn(db, true);
    W.setBenchmarkOn(db, false);
    const lib = readLibrary(db);
    expect(lib.settings.benchmark).toBeUndefined();
    expect(benchmarkOf(lib).books).toBe(0);
    expect(benchmarkFigures(lib)).toEqual({ year: new Date().getFullYear() - 1, books: 0 });
  });

  test('saving new figures turns it back on', () => {
    const db = memoryDb();
    W.setBenchmarkOn(db, false);
    W.setBenchmark(db, 2021, 30);
    expect(benchmarkOff(readLibrary(db))).toBe(false);
  });
});

describe('fonts', () => {
  test('every font has faces; classic is serif titles with the system body', () => {
    for (const f of FONT_NAMES) expect(FACES[f].display).toBeTruthy();
    expect(FACES.classic.body).toBeUndefined();
    expect(facesFor(undefined)).toBe(FACES.classic);
    expect(facesFor('nonsense' as never)).toBe(FACES.classic);
  });

  test('a chosen font persists, and an unknown one is refused or ignored', () => {
    const db = memoryDb();
    W.setFont(db, 'palatino');
    expect(readSettings(db).font).toBe('palatino');
    expect(() => W.setFont(db, 'comic' as never)).toThrow();
    db.runSync("UPDATE settings SET value = '\"comic\"' WHERE key = 'font'", []);
    expect(readSettings(db).font).toBeUndefined();
  });
});

describe('text strength steps', () => {
  test('soft, standard and bright are well apart and every step stays readable', () => {
    for (const base of ['night', 'ember', 'paper'] as const) {
      const bg = palettes[base].bg;
      const { soft, standard, bright } = INK[base];
      expect(contrast(soft, bg)).toBeGreaterThanOrEqual(7);
      // Soft to bright was about 1.5:1 before; now at least 2:1, and each step is a clear move.
      expect(contrast(soft, bright)).toBeGreaterThanOrEqual(2);
      expect(contrast(soft, standard)).toBeGreaterThanOrEqual(1.4);
      expect(contrast(standard, bright)).toBeGreaterThanOrEqual(1.05);
      expect(standard).toBe(palettes[base].ink);
    }
  });
});

describe('keep the screen on', () => {
  test('on unless switched off, and it persists', () => {
    const db = memoryDb();
    expect(readSettings(db).awake).toBeUndefined();
    W.setKeepAwake(db, false);
    expect(readSettings(db).awake).toBe(false);
    W.setKeepAwake(db, true);
    expect(readSettings(db).awake).toBe(true);
  });
});

describe('Live Activity', () => {
  test('on unless switched off, and it persists', () => {
    const db = memoryDb();
    expect(readSettings(db).live_activity).toBeUndefined();
    W.setLiveActivity(db, false);
    expect(readSettings(db).live_activity).toBe(false);
    W.setLiveActivity(db, true);
    expect(readSettings(db).live_activity).toBe(true);
  });
});

describe('settings travel with backups', () => {
  test('export and import carry lap size, font, benchmark off, keep-awake and Live Activity', () => {
    const a = memoryDb();
    importLibrary(a, seed());
    W.setLapPages(a, 25);
    W.setFont(a, 'georgia');
    W.setBenchmark(a, 2019, 40);
    W.setBenchmarkOn(a, false);
    W.setKeepAwake(a, false);
    W.setLiveActivity(a, false);
    const out = JSON.parse(JSON.stringify(exportLibrary(readLibrary(a), () => null)));
    const b = memoryDb();
    importLibrary(b, out);
    expect(readSettings(b)).toMatchObject({ lap_pages: 25, font: 'georgia', awake: false, live_activity: false, benchmark: { year: 2019, books: 40, off: true } });
  });

  test('an import never replaces what was chosen here, and rejects bad values', () => {
    const db = memoryDb();
    W.setLapPages(db, 20);
    W.setFont(db, 'mono');
    importLibrary(db, file({ lap_pages: 15, font: 'book' }));
    expect(readSettings(db)).toMatchObject({ lap_pages: 20, font: 'mono' });
    const fresh = memoryDb();
    importLibrary(fresh, file({ lap_pages: 500, font: 'comic', awake: 'yes', live_activity: 'yes', benchmark: { year: 2020, books: 5, off: 'sure' } }));
    const s = readSettings(fresh);
    expect(s.lap_pages).toBe(10);
    expect(s.font).toBeUndefined();
    expect(s.awake).toBeUndefined();
    expect(benchmarkOff({ settings: s })).toBe(false);
  });

  test('meta.history on books is untouched by settings changes', () => {
    const db = memoryDb();
    importLibrary(db, seed());
    W.addBook(db, { id: 'old', title: 'An Old Read', shelf: 'read', finished: '2020-02-20', meta: { history: { days: 9, score: 'A' } } });
    const before = readLibrary(db).books.map((b) => b.meta?.history);
    W.setLapPages(db, 30);
    W.setFont(db, 'modern');
    W.setBenchmarkOn(db, false);
    expect(readLibrary(db).books.map((b) => b.meta?.history)).toEqual(before);
    expect(before.some(Boolean)).toBe(true);
  });
});

describe('settings sync between devices', () => {
  test('lap size, font and benchmark off arrive on another device', async () => {
    const cloud = new FakeCloud();
    const phone = device(cloud, 'phone');
    const ipad = device(cloud, 'ipad');
    W.setLapPages(phone.db, 25);
    W.setFont(phone.db, 'palatino');
    W.setBenchmark(phone.db, 2019, 40);
    W.setBenchmarkOn(phone.db, false);
    await settle([phone, ipad], Date.parse('2026-12-11T03:00:00Z'));
    expect(readSettings(ipad.db)).toMatchObject({ lap_pages: 25, font: 'palatino', benchmark: { year: 2019, books: 40, off: true } });
  });
});

describe('iCloud status', () => {
  const now = Date.parse('2026-12-11T15:00:00');
  const report = (state: any, waiting = 0) => ({ state, pulled: 0, pushed: 0, waiting });

  test('no iCloud in this build says so and shows no time', () => {
    const v = syncView({ cloud: false, report: null, syncedAt: 123, now });
    expect(v.title).toMatch(/Not available/);
    expect(v.detail).not.toMatch(/Last synced/);
  });

  test('before the first round it does not invent a time', () => {
    expect(syncView({ cloud: true, report: null, syncedAt: null, now }).detail).toBe('Waiting for the first sync.');
    expect(syncView({ cloud: true, report: report('offline'), syncedAt: null, now }).detail).toMatch(/Not synced yet/);
  });

  test('last synced is the engine time, in plain words', () => {
    expect(agoLine(now - 20_000, now)).toBe('just now');
    expect(agoLine(now - 60_000, now)).toBe('1 minute ago');
    expect(agoLine(now - 12 * 60_000, now)).toBe('12 minutes ago');
    expect(agoLine(now - 3 * 3600_000, now)).toMatch(/^today at /);
    expect(agoLine(now - 26 * 3600_000, now)).toMatch(/^yesterday at /);
    expect(agoLine(now - 5 * 86_400_000, now)).toMatch(/^Dec 6 at /);
    const v = syncView({ cloud: true, report: report('synced'), syncedAt: now - 5 * 60_000, now });
    expect(v).toMatchObject({ title: 'On', tone: 'good' });
    expect(v.detail).toBe('Last synced 5 minutes ago.');
  });

  test('problems are named, with what is waiting', () => {
    expect(syncView({ cloud: true, report: report('noAccount'), syncedAt: null, now })).toMatchObject({ title: 'Not signed in to iCloud', tone: 'bad' });
    expect(syncView({ cloud: true, report: report('offline', 3), syncedAt: now - 3600_000, now }).detail).toMatch(/3 changes are waiting to send/);
    expect(syncView({ cloud: true, report: report('partial', 1), syncedAt: now, now }).detail).toMatch(/1 change will go on the next try/);
    expect(syncView({ cloud: true, report: report('accountChanged'), syncedAt: null, now }).title).toMatch(/account changed/);
    expect(syncView({ cloud: true, report: report('restricted'), syncedAt: null, now }).title).toMatch(/restricted/);
  });

  test('where the library is: iCloud only once a round finished with nothing waiting', () => {
    const place = (state: any, syncedAt: number | null = null, cloud = true) => libraryPlace({ cloud, report: state && report(state), syncedAt });
    expect(place(null, null, false)).toBe('device');
    expect(place('synced', now)).toBe('icloud');
    for (const s of ['noAccount', 'restricted', 'unavailable', 'notSetUp']) {
      expect(place(s)).toBe('device');
      // Synced before, so iCloud has some of it.
      expect(place(s, now)).toBe('unsure');
    }
    for (const s of [null, 'offline', 'partial', 'failed', 'accountChanged']) for (const at of [null, now]) expect(place(s, at)).toBe('unsure');
  });

  test('a build without iCloud says which kind, since each has a different fix', () => {
    const view = (build: CloudBuild) => syncView({ cloud: false, build, report: null, syncedAt: null, now });
    expect(view('expoGo')).toMatchObject({ title: 'Not available in Expo Go', tone: 'dim' });
    expect(view('expoGo').detail).toMatch(/build from EAS/);
    expect(view('noModule')).toMatchObject({ title: 'This build has no iCloud module', tone: 'bad' });
    expect(view('noModule').detail).toMatch(/Install a fresh build/);
    expect(view('noContainer')).toMatchObject({ title: 'This build has no iCloud container', tone: 'bad' });
    expect(view('otherPlatform').title).toBe('Not available in this build');
    for (const b of ['expoGo', 'noModule', 'noContainer', 'otherPlatform'] as CloudBuild[]) expect(view(b).detail).toMatch(/keep a backup/);
  });

  test('which kind of build, from the facts the app can see', () => {
    const ios = { os: 'ios', expoGo: false, module: true, container: true };
    expect(cloudBuildOf(ios)).toBe('ready');
    expect(cloudBuildOf({ ...ios, os: 'web' })).toBe('otherPlatform');
    expect(cloudBuildOf({ ...ios, os: 'android' })).toBe('otherPlatform');
    expect(cloudBuildOf({ ...ios, expoGo: true, module: false, container: false })).toBe('expoGo');
    expect(cloudBuildOf({ ...ios, module: false, container: false })).toBe('noModule');
    expect(cloudBuildOf({ ...ios, container: false })).toBe('noContainer');
  });

  test('setup and account problems are never shown as waiting for a connection', () => {
    const r = (state: any, error?: string) => ({ ...report(state), error });
    expect(syncView({ cloud: true, report: r('unavailable'), syncedAt: null, now })).toMatchObject({ title: 'iCloud needs you to sign in again', tone: 'bad' });
    const notSetUp = syncView({ cloud: true, report: r('notSetUp', 'Bad Container'), syncedAt: null, now });
    expect(notSetUp).toMatchObject({ title: 'iCloud is not set up for NightTurn', tone: 'bad' });
    expect(notSetUp.detail).toMatch(/iCloud said: "Bad Container"/);
    const failed = syncView({ cloud: true, report: r('failed', 'Server rejected request'), syncedAt: now, now });
    expect(failed).toMatchObject({ title: 'iCloud refused the sync', tone: 'bad' });
    expect(failed.detail).toMatch(/Server rejected request.*It will try again/);
    expect(syncView({ cloud: true, report: { ...report('partial', 2), error: 'Cannot create new type Book' }, syncedAt: now, now }).detail).toMatch(/2 changes will go on the next try\. iCloud said: "Cannot create new type Book"/);
    expect(syncView({ cloud: true, report: r('noAccount'), syncedAt: null, now }).detail).toMatch(/iCloud is on for NightTurn/);
  });
});
