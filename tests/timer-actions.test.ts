// The timer actions the Timer, Stop and Note screens call (lib/actions.ts), run against the real
// store on the seed library: what the Maestro timer flows do through the UI, checked here at the
// level where a regression would start. The pure timer maths has its own tests (timer-pace,
// timer-note, db); these cover what the actions add on top: the shelf, the verdict, the
// finished flag, the snapshot the recap compares with, and discarding. The Stop sheet's quick
// picks are in stop-picks.test.ts.
import { afterEach, beforeEach, describe, expect, jest, test } from '@jest/globals';
import * as T from '../lib/timer';

jest.mock('../lib/haptics', () => ({ haptic: { lap: () => {}, record: () => {}, tap: () => {}, select: () => {}, warn: () => {} } }));
jest.mock('../lib/db/open', () => ({
  openLibraryDb: async () => {
    const { memoryDb, seed } = require('./sqlite');
    const db = memoryDb();
    require('../lib/db/import').importLibrary(db, seed());
    return db;
  },
}));

type Store = typeof import('../lib/store');
type Actions = typeof import('../lib/actions');
let store: Store;
let A: Actions;
let now = Date.parse('2026-12-24T03:00:00Z');
const at = (ms: number) => {
  now = ms;
  jest.setSystemTime(ms);
};
const later = (seconds: number) => at(now + seconds * 1000);

const state = () => store.useStore.getState();
const book = (id: string) => state().lib.books.find((b) => b.id === id)!;
const live = () => state().live!;

beforeEach(async () => {
  jest.useFakeTimers({ doNotFake: ['nextTick', 'setImmediate'] });
  at(Date.parse('2026-12-24T03:00:00Z'));
  jest.isolateModules(() => {
    store = require('../lib/store');
    A = require('../lib/actions');
  });
  await store.boot();
});
afterEach(() => {
  jest.useRealTimers();
});

describe('starting the clock', () => {
  test('on the current book: a running timer from its bookmark, with the seed pace to beat', () => {
    A.startTimer('b1', 286, 10, 380);
    expect(live()).toMatchObject({ bookId: 'b1', startPage: 286, lapPages: 10, splits: [] });
    expect(live().runningSince).not.toBeNull();
    expect(live().par).toBeGreaterThan(60);
    expect(T.lapTarget(live(), 380)).toBe(10);
  });

  test('on a Want to Read book: it moves to Reading', () => {
    const want = state().lib.books.find((b) => b.shelf === 'want')!;
    A.startTimer(want.id, 0, 10, want.total_pages);
    expect(book(want.id).shelf).toBe('current');
  });

  test('a page count typed on the Start sheet is saved to the book', () => {
    A.startTimer('b1', 286, 10, 400);
    expect(book('b1').total_pages).toBe(400);
  });

  test('clears a verdict left over from an earlier sitting', () => {
    store.useStore.setState({ verdict: { n: 1, pages: 10, seconds: 600, delta: 0 } as never });
    A.startTimer('b1', 286, 10, 380);
    expect(state().verdict).toBeNull();
  });
});

describe('laps', () => {
  beforeEach(() => A.startTimer('b1', 286, 10, 380));

  test('a lap after the 3 second minimum records a split and a verdict; a quicker tap is ignored', () => {
    later(2);
    A.recordLap();
    expect(live().splits).toHaveLength(0);
    later(5);
    A.recordLap();
    expect(live().splits).toEqual([{ pages: 10, ms: 7000 }]);
    expect(state().verdict).toMatchObject({ n: 1, pages: 10 });
    expect(T.currentPage(live())).toBe(296);
  });

  test('undo takes the lap back, keeps its time on the clock, and clears the verdict', () => {
    later(10);
    A.recordLap();
    later(4);
    A.undoLap();
    expect(live().splits).toHaveLength(0);
    expect(state().verdict).toBeNull();
    expect(T.lapMs(live(), now)).toBe(14000);
  });

  test('restart throws away the running lap only', () => {
    later(10);
    A.recordLap();
    later(600);
    A.restartLap();
    expect(live().splits).toHaveLength(1);
    expect(T.lapMs(live(), now)).toBe(0);
    expect(state().verdict).toBeNull();
  });

  test('a paused clock does not lap, and time paused does not count', () => {
    later(10);
    A.pauseTimer();
    A.recordLap();
    expect(live().splits).toHaveLength(0);
    later(300);
    A.resumeTimer();
    later(5);
    A.recordLap();
    expect(live().splits).toEqual([{ pages: 10, ms: 15000 }]);
  });

  test('changing the lap size mid-session changes the next lap, not the default in Settings', () => {
    A.changeLapSize(20);
    expect(T.lapTarget(live(), 380)).toBe(20);
    expect(state().lib.settings.lap_pages).toBe(10);
  });

  test('the last lap of a book is only as long as the pages left', () => {
    A.discardTimer();
    A.startTimer('b1', 375, 10, 380);
    later(30);
    A.recordLap();
    expect(live().splits).toEqual([{ pages: 5, ms: 30000 }]);
    expect(T.lapTarget(live(), 380)).toBe(0);
  });
});

describe('the -15s and +15s buttons', () => {
  const back = () => A.nudgeLap(-T.NUDGE_MS);
  const forward = () => A.nudgeLap(T.NUDGE_MS);
  beforeEach(() => A.startTimer('b1', 286, 10, 380));

  test('while running: 15 seconds either way, and the clock carries on from there', () => {
    later(60);
    back();
    expect(T.lapMs(live(), now)).toBe(45_000);
    later(10);
    expect(T.lapMs(live(), now)).toBe(55_000);
    forward();
    expect(T.lapMs(live(), now)).toBe(70_000);
    expect(T.sessionMs(live(), now)).toBe(70_000);
  });

  test('while paused: the same, and it stays paused', () => {
    later(60);
    A.pauseTimer();
    later(300);
    back();
    expect(T.lapMs(live(), now)).toBe(45_000);
    forward();
    forward();
    later(300);
    expect(T.lapMs(live(), now)).toBe(75_000);
    expect(live().runningSince).toBeNull();
    A.resumeTimer();
    later(5);
    expect(T.lapMs(live(), now)).toBe(80_000);
  });

  test('taps stack: three back is 45 seconds', () => {
    later(100);
    back();
    back();
    back();
    expect(T.lapMs(live(), now)).toBe(55_000);
  });

  test.each([true, false])('never goes below 0, and nothing is owed afterwards (running: %s)', (running) => {
    later(10);
    if (!running) A.pauseTimer();
    back();
    back();
    expect(T.lapMs(live(), now)).toBe(0);
    forward();
    expect(T.lapMs(live(), now)).toBe(15_000);
  });

  test('a screen drawn from a moment before the tap still never shows a negative time', () => {
    later(20);
    back();
    back();
    expect(T.lapMs(live(), now - 250)).toBe(0);
  });

  test('leaves recorded laps, the pages, and the pace to beat alone, even when clamped', () => {
    later(600);
    A.recordLap();
    later(5);
    const before = live();
    back();
    back();
    expect(live()).toEqual({ ...before, accumMs: 0, runningSince: now, savedAt: now });
    expect(live().splits).toEqual([{ pages: 10, ms: 600_000 }]);
    expect(T.livePace(live())).toBe(60);
  });

  test('a lap recorded afterwards keeps the adjusted time, and so does its verdict', () => {
    later(600);
    back();
    A.recordLap();
    expect(live().splits).toEqual([{ pages: 10, ms: 585_000 }]);
    expect(state().verdict!.seconds).toBe(585);
    expect(state().verdict!.delta).toBeCloseTo(585 - live().par! * 10);
  });

  test('the Stop sheet and the logged session use the adjusted time', () => {
    later(600);
    forward();
    expect(T.preview(live(), 296, now).seconds).toBe(615);
    const r = A.stopTimer(296, null, now);
    expect(state().lib.sessions.find((s) => s.id === r.sessionId)).toMatchObject({ start_page: 286, end_page: 296, seconds: 615 });
  });

  test('the adjustment is saved, so it survives the app being closed', () => {
    later(60);
    back();
    const { readLive } = require('../lib/db/live') as typeof import('../lib/db/live');
    expect(T.lapMs(readLive(store.database())!, now)).toBe(45_000);
  });

  test('with no timer running they do nothing', () => {
    A.discardTimer();
    back();
    expect(state().live).toBeNull();
  });
});

describe('a note mid-session', () => {
  beforeEach(() => A.startTimer('b1', 286, 10, 380));

  test('holds a running clock while writing and picks it up again after', () => {
    later(20);
    const held = A.pauseForNote();
    expect(held).toBe(true);
    expect(live().runningSince).toBeNull();
    later(120);
    A.resumeAfterNote(held);
    expect(live().runningSince).not.toBeNull();
    expect(T.lapMs(live(), now)).toBe(20000);
  });

  test('leaves a clock that was already paused paused', () => {
    A.pauseTimer();
    const held = A.pauseForNote();
    expect(held).toBe(false);
    A.resumeAfterNote(held);
    expect(live().runningSince).toBeNull();
  });
});

describe('stopping', () => {
  test('logs the session, moves the bookmark, and keeps the library from before it for the recap', () => {
    A.startTimer('b1', 286, 10, 380);
    const before = state().lib;
    later(600);
    const r = A.stopTimer(296, null, now);
    expect(r).toMatchObject({ bookId: 'b1', finished: false });
    expect(state().live).toBeNull();
    expect(state().before).toBe(before);
    expect(book('b1').current_page).toBe(296);
    expect(state().lib.sessions.find((s) => s.id === r.sessionId)).toMatchObject({ start_page: 286, end_page: 296, pages: 10, seconds: 600 });
  });

  test('a typed reading time replaces the clock', () => {
    A.startTimer('b1', 286, 10, 380);
    later(5000);
    const r = A.stopTimer(300, 1500, now);
    expect(state().lib.sessions.find((s) => s.id === r.sessionId)?.seconds).toBe(1500);
  });

  test('reaching the last page finishes the book: Read, with a finished date', () => {
    A.startTimer('b1', 370, 10, 380);
    later(600);
    const r = A.stopTimer(380, null, now);
    expect(r.finished).toBe(true);
    expect(book('b1')).toMatchObject({ shelf: 'read', current_page: 380 });
    expect(book('b1').finished).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });

  test('starting a finished book again puts it back on Reading, and a partial sitting does not finish it', () => {
    A.startTimer('b1', 370, 10, 380);
    later(600);
    A.stopTimer(380, null, now);
    A.startTimer('b1', 0, 10, 380);
    // Starting it again put it back on Reading; it was Read when the earlier sitting ended.
    expect(book('b1').shelf).toBe('current');
    later(600);
    expect(A.stopTimer(20, null, now).finished).toBe(false);
  });
});

describe('discarding', () => {
  test('logs nothing and leaves the bookmark where it was', () => {
    const sessions = state().lib.sessions.length;
    A.startTimer('b1', 286, 10, 380);
    later(600);
    A.recordLap();
    A.discardTimer();
    expect(state().live).toBeNull();
    expect(state().verdict).toBeNull();
    expect(state().lib.sessions).toHaveLength(sessions);
    expect(book('b1').current_page).toBe(286);
  });
});
