// Laps by percent, for a Kindle (lib/laps.ts): a percent only sets how many whole pages a lap is
// and how a place reads. What is recorded stays pages, so pace, history and badges are unchanged.
import { afterEach, beforeEach, describe, expect, jest, test } from '@jest/globals';
import { exportLibrary, importLibrary } from '../lib/db/import';
import { readLive, saveLive } from '../lib/db/live';
import { migrate, MIGRATIONS } from '../lib/db/migrations';
import { readLibrary, readSettings } from '../lib/db/read';
import * as W from '../lib/db/write';
import { lapWords, pageOfPercent, percentPicks, percentSpan, splitWords } from '../lib/laps';
import * as T from '../lib/timer';
import { percentPages } from '../lib/types';
import { memoryDb, rawDb, seed } from './sqlite';

jest.mock('../lib/haptics', () => ({ haptic: { lap: () => {}, record: () => {}, tap: () => {}, select: () => {}, warn: () => {} } }));
jest.mock('../lib/db/open', () => ({
  openLibraryDb: async () => {
    const { memoryDb: open, seed: data } = require('./sqlite');
    const db = open();
    require('../lib/db/import').importLibrary(db, data());
    return db;
  },
}));

const live = (over: Partial<T.Live> = {}): T.Live => ({ ...T.startLive({ sessionId: 's1', bookId: 'b1', startPage: 0, lapPages: 10, lapPercent: 3, par: 60 }, 1), ...over });
const lap = (l: T.Live, total: number, at: number) => T.lap(l, total, [], at)!.live;

describe('a percent of the book in whole pages', () => {
  test.each([
    [1, 300, 3],
    [3, 300, 9],
    [5, 300, 15],
    [3, 380, 11], // 11.4 rounds down
    [1, 380, 4], // 3.8 rounds up
    [5, 250, 13], // 12.5 rounds up
    [1, 40, 1], // 0.4 is still a page
    [1, 1, 1],
  ])('%i%% of %i pages is %i', (percent, total, pages) => expect(percentPages(percent, total)).toBe(pages));

  test('no page count: no number is made up, and the lap falls back to pages', () => {
    expect(percentPages(3, 0)).toBe(0);
    expect(T.inPercent(live(), 0)).toBe(false);
    expect(T.lapTarget(live(), 0)).toBe(10);
    expect(lapWords(live({ startPage: 20 }), 0)).toEqual({ range: 'pages 20 to 30', goal: 'page 30', size: '10 pages this lap' });
  });

  test('the last lap is only as long as the pages left', () => {
    const l = live({ startPage: 375 });
    expect(T.lapTarget(l, 380)).toBe(5);
    expect(lapWords(l, 380)).toEqual({ range: '99% to 100%', goal: '100%', size: 'To the end of the book' });
    expect(T.lapTarget(live({ startPage: 380 }), 380)).toBe(0);
  });
});

describe('how a lap reads', () => {
  test('percent laps in percent, page laps in pages', () => {
    expect(lapWords(live(), 300)).toEqual({ range: '0% to 3%', goal: '3%', size: '3% this lap' });
    expect(lapWords(live({ lapPercent: null }), 300)).toEqual({ range: 'pages 0 to 10', goal: 'page 10', size: '10 pages this lap' });
  });

  test('both ends never read the same, and only the last page is 100%', () => {
    expect(percentSpan(3, 4, 120)).toEqual({ from: '2.5', to: '3.3' });
    expect(percentSpan(2990, 2999, 3000)).toEqual({ from: '99.7', to: '99.9' });
    expect(percentSpan(2999, 3000, 3000)).toEqual({ from: '99', to: '100' });
  });

  test('each recorded lap keeps the terms it was read in after a switch', () => {
    let l = lap(live(), 300, 600_000);
    l = lap({ ...l, lapPercent: null }, 300, 1_200_000);
    l = lap({ ...l, lapPercent: 5 }, 300, 1_800_000);
    expect(l.splits.map((s) => s.pages)).toEqual([9, 10, 15]);
    expect([0, 1, 2].map((i) => splitWords(l, i, 300))).toEqual(['0% to 3%', '10 pages', '6% to 11%']);
  });

  test('pace, verdict and the logged session are those of a page lap of the same length', () => {
    const a = T.lap(live(), 300, [], 600_001)!;
    const b = T.lap(live({ lapPercent: null, lapPages: 9 }), 300, [], 600_001)!;
    expect(a.verdict).toEqual(b.verdict);
    expect(T.livePace(a.live)).toBe(T.livePace(b.live));
    expect(T.preview(a.live, 15, 900_000)).toEqual(T.preview(b.live, 15, 900_000));
  });
});

describe('stopping at a percent', () => {
  // 11-page laps from page 286 of 380: the last one ended on 297, which is 78.2%.
  const l = lap(live({ startPage: 286 }), 380, 600_000);
  const picks = percentPicks(T.stopSuggestions(l, 380, 600_000 + 5 * 60_000), 380);

  test('picks read as the timer did', () => {
    expect(picks.map((p) => [p.page, p.text])).toEqual([[297, '78'], [302, '79'], [308, '81']]);
  });

  test('typing the percent the last lap ended on means that page, so its laps are kept', () => {
    expect(pageOfPercent('78', picks, 380)).toBe(297);
    expect(pageOfPercent('78%', picks, 380)).toBe(297);
    expect(T.preview(l, pageOfPercent('78', picks, 380)!, 600_000).splits).toHaveLength(1);
  });

  test('any other percent is worked out from the page count, and nonsense is refused', () => {
    expect(pageOfPercent('90', picks, 380)).toBe(342);
    expect(pageOfPercent('101', picks, 380)).toBeNull();
    expect(pageOfPercent('', picks, 380)).toBeNull();
  });

  test('two picks inside one percent: the lap ends keep the whole number, the guess is exact', () => {
    const near = percentPicks([{ page: 297, label: '' }, { page: 298, label: '' }, { page: 301, label: '' }], 380);
    expect(near.map((p) => p.text)).toEqual(['78', '78.4', '79']);
    for (const p of near) expect(pageOfPercent(p.text, near, 380)).toBe(p.page);
  });
});

describe('the choice is remembered', () => {
  test('pages until percent is picked, then percent, then back', () => {
    const db = memoryDb();
    W.setLapChoice(db, 'page', 3);
    expect(db.getAllSync('SELECT * FROM settings', [])).toEqual([]);
    W.setLapChoice(db, 'percent', 5);
    expect(readSettings(db)).toMatchObject({ lap_unit: 'percent', lap_percent: 5, lap_pages: 10 });
    W.setLapChoice(db, 'page', null);
    expect(readSettings(db)).toMatchObject({ lap_unit: 'page', lap_percent: 5 });
    expect(() => W.setLapChoice(db, 'percent', 4)).toThrow('Percent per lap: 1, 3, 5.');
  });

  test('it travels with a backup, and bad values are left out', () => {
    const a = memoryDb();
    W.setLapChoice(a, 'percent', 1);
    const b = memoryDb();
    importLibrary(b, JSON.parse(JSON.stringify(exportLibrary(readLibrary(a), () => null))));
    expect(readSettings(b)).toMatchObject({ lap_unit: 'percent', lap_percent: 1 });
    const c = memoryDb();
    importLibrary(c, { books: [], laps: [], settings: { lap_unit: 'chapter', lap_percent: 40 } });
    expect(readSettings(c).lap_unit).toBeUndefined();
    expect(readSettings(c).lap_percent).toBeUndefined();
  });

  test('a timer running through the update keeps going, in pages', () => {
    const db = rawDb();
    migrate(db, MIGRATIONS.slice(0, 3));
    importLibrary(db, seed());
    db.runSync("INSERT INTO live_session (id, session_id, book_id, start_page, lap_pages, started_at, running_since, accum_ms, splits, par, saved_at) VALUES (1, 'live', 'b1', 286, 10, 1, 1, 0, '[]', 60, 1)", []);
    migrate(db);
    expect(readLive(db)).toMatchObject({ sessionId: 'live', lapPages: 10, lapPercent: null });
    saveLive(db, { ...readLive(db)!, lapPercent: 3 });
    expect(readLive(db)!.lapPercent).toBe(3);
  });
});

describe('in the timer', () => {
  let store: typeof import('../lib/store');
  let A: typeof import('../lib/actions');
  let now = 0;
  const later = (seconds: number) => jest.setSystemTime((now += seconds * 1000));
  const running = () => store.useStore.getState().live!;
  const settings = () => store.useStore.getState().lib.settings;

  beforeEach(async () => {
    jest.useFakeTimers({ doNotFake: ['nextTick', 'setImmediate'] });
    jest.setSystemTime((now = Date.parse('2026-12-24T03:00:00Z')));
    jest.isolateModules(() => {
      store = require('../lib/store');
      A = require('../lib/actions');
    });
    await store.boot();
  });
  afterEach(() => {
    jest.useRealTimers();
  });

  test('a percent session logs whole pages, and the next timer remembers percent', () => {
    A.startTimer('b1', 286, 10, 380, { unit: 'percent', percent: 3 });
    later(700);
    A.recordLap();
    expect(running().splits).toEqual([{ pages: 11, ms: 700_000, percent: true }]);
    const { sessionId } = A.stopTimer(297, null, now);
    expect(store.useStore.getState().lib.sessions.find((s) => s.id === sessionId)).toMatchObject({ pages: 11, seconds: 700, splits: [{ pages: 11, seconds: 700 }] });
    expect(settings()).toMatchObject({ lap_unit: 'percent', lap_percent: 3 });
  });

  test('switching mid-session changes the next lap, not the ones recorded, and back again', () => {
    A.startTimer('b1', 286, 10, 380);
    later(600);
    A.recordLap();
    A.changeLapPercent(5);
    expect(T.lapTarget(running(), 380)).toBe(19);
    expect(running().splits).toEqual([{ pages: 10, ms: 600_000 }]);
    later(600);
    A.recordLap();
    A.changeLapPercent(null);
    expect(T.lapTarget(running(), 380)).toBe(10);
    expect([0, 1].map((i) => splitWords(running(), i, 380))).toEqual(['10 pages', '78% to 83%']);
    expect(settings()).toMatchObject({ lap_unit: 'page', lap_percent: 5, lap_pages: 10 });
  });

  test('no page count: this session laps in pages, and percent is still there for the next book', () => {
    A.startTimer('b1', 286, 10, 0, { unit: 'percent', percent: 3 });
    expect(running().lapPercent).toBeNull();
    expect(T.lapTarget(running(), 0)).toBe(10);
    expect(settings().lap_unit).toBe('percent');
  });

  test('a page-lap session leaves no new setting behind', () => {
    A.startTimer('b1', 286, 10, 380, { unit: 'page', percent: 3 });
    expect(running().lapPercent).toBeNull();
    expect(settings().lap_unit).toBeUndefined();
    expect(settings().lap_percent).toBeUndefined();
  });
});
