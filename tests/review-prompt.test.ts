// When the app asks for an App Store review, and above all when it does not. Runs the real store,
// database and timer actions on the seed library; only Apple's prompt is replaced, by a counter.
import { afterEach, beforeEach, describe, expect, jest, test } from '@jest/globals';
import fs from 'node:fs';
import path from 'node:path';
import type { ReactElement, ReactNode } from 'react';
import { exportLibrary } from '../lib/db/import';
import * as W from '../lib/db/write';
import { addDays, dayOf } from '../lib/dates';
import * as R from '../lib/review';
import { memoryDb } from './sqlite';

const mockApple = { asked: 0, available: true, fails: false };
const mockApp = { os: 'ios', state: 'active' };
jest.mock('expo-store-review', () => ({
  isAvailableAsync: async () => mockApple.available,
  requestReview: async () => {
    mockApple.asked++;
    if (mockApple.fails) throw new Error('ERR_STORE_REVIEW_FAILED');
  },
}));
// The preset turns react-native imports into these.
jest.mock('react-native-web/dist/exports/Platform', () => ({ get OS() { return mockApp.os; }, select: (o: Record<string, unknown>) => o.default }));
jest.mock('react-native-web/dist/exports/AppState', () => ({ get currentState() { return mockApp.state; } }));
jest.mock('../lib/haptics', () => ({ haptic: { lap: () => {}, record: () => {}, tap: () => {}, select: () => {}, warn: () => {} } }));
jest.mock('../lib/db/open', () => ({
  openLibraryDb: async () => {
    const { memoryDb: open, seed } = require('./sqlite');
    const db = open();
    require('../lib/db/import').importLibrary(db, seed());
    return db;
  },
}));
// The two sheets are drawn as plain elements, enough to find Done and press it.
let mockParams: Record<string, string> = {};
jest.mock('expo-router', () => ({ useRouter: () => ({ push: () => {}, dismissAll: () => {} }), useLocalSearchParams: () => mockParams }));
jest.mock('../hooks', () => ({ useClose: () => () => {} }));
jest.mock('../components/controls', () => ({ Button: () => null, Stars: () => null, Toggle: () => null }));
jest.mock('../components/Cover', () => ({ Cover: () => null }));
jest.mock('../components/layout', () => ({ Row: () => null, Section: () => null, Sheet: () => null }));
jest.mock('../components/SessionSummary', () => ({ SessionSummary: () => null, SummaryFigures: () => null }));
jest.mock('../components/Text', () => ({ Text: () => null }));
jest.mock('../theme', () => ({ space: {} }));
jest.mock('react', () => ({
  ...(jest.requireActual('react') as object),
  useState: (initial: unknown) => [typeof initial === 'function' ? initial() : initial, () => {}],
}));
jest.mock('zustand', () => ({
  // Outside a renderer, a store hook just reads the store.
  create: (init: () => object) => {
    let state = init() as Record<string, unknown>;
    return Object.assign((pick: (s: object) => unknown) => pick(state), { getState: () => state, setState: (next: object) => (state = { ...state, ...next }) });
  },
}));
/* eslint-disable import/first */
import { ReviewAsks } from '../components/ReviewAsks';
import * as A from '../lib/actions';
import { askForReview } from '../lib/askReview';
import { act, boot, database, useStore } from '../lib/store';
import Finished from '../screens/Finished';
import Recap from '../screens/Recap';
/* eslint-enable import/first */

type El = ReactElement<Record<string, any>>;
function elements(node: ReactNode): El[] {
  if (Array.isArray(node)) return node.flatMap(elements);
  if (!node || typeof node !== 'object' || !('props' in node)) return [];
  const el = node as El;
  return [el, ...elements(el.props.children), ...elements(el.props.footer)];
}
const pressDone = (screen: ReactNode) => elements(screen).find((e) => e.props.title === 'Done')!.props.onPress();

const lib = () => useStore.getState().lib;
const book = () => lib().books.find((b) => b.id === 'b1')!;
/** The seed reads at about 68 seconds a page. */
const USUAL = 68;
const tick = (ms: number) => jest.advanceTimersByTimeAsync(ms);

/** Read some pages on the timer and log them. */
function read(pages: number, pace: number) {
  const from = book().current_page;
  A.startTimer('b1', from, 10, 380);
  jest.setSystemTime(Date.now() + pages * pace * 1000);
  return A.stopTimer(from + pages, null, Date.now());
}
/** Log a session, then ask as Done does, and wait it out. */
async function ask(sessionId: string) {
  const asked = askForReview(sessionId);
  await tick(5000);
  return asked;
}
/** Finish the book a little ahead of pace, in one believable sitting. */
const finishBook = (pace = USUAL - 1) => {
  act((db) => W.updateBook(db, 'b1', { current_page: 340 }));
  return read(40, pace);
};
const goodSession = () => read(5, USUAL - 25);
const later = (days: number) => jest.setSystemTime(Date.now() + days * 864e5);
/** Start the book again so there are pages to read. */
const rewind = () => act((db) => W.updateBook(db, 'b1', { current_page: 100 }));

beforeEach(async () => {
  Object.assign(mockApple, { asked: 0, available: true, fails: false });
  Object.assign(mockApp, { os: 'ios', state: 'active' });
  jest.useFakeTimers({ doNotFake: ['nextTick', 'setImmediate'] });
  jest.setSystemTime(Date.parse('2026-12-28T03:00:00Z'));
  await boot();
  const db = database();
  // The store is shared, so put back the seed library, with one session more than the four it ships with.
  for (const t of ['laps', 'notes', 'sessions', 'books', 'live_session', 'settings']) db.runSync(`DELETE FROM ${t}`, []);
  db.runSync("DELETE FROM sync_state WHERE key = 'review_asks'", []);
  const { seed } = require('./sqlite');
  require('../lib/db/import').importLibrary(db, seed());
  act((d) => W.logSession(d, { id: 'fifth', book_id: 'b1', at: '2026-12-20T03:00:00.000Z', date: '2026-12-19', start_page: 286, end_page: 296, seconds: 10 * USUAL }));
  rewind();
  useStore.setState({ before: null });
});
afterEach(() => {
  jest.useRealTimers();
});

describe('good moments', () => {
  test('finishing a book asks once, after the sheet has closed', async () => {
    const r = finishBook();
    expect(r.finished).toBe(true);
    const asked = askForReview(r.sessionId);
    await tick(500);
    expect(mockApple.asked).toBe(0);
    await tick(1000);
    expect(await asked).toBe(true);
    expect(mockApple.asked).toBe(1);
    expect(R.readAsks(database())).toEqual({ days: [dayOf()], stopped: false });
  });

  test('beating the usual pace by a minute asks', async () => {
    expect(await ask(goodSession().sessionId)).toBe(true);
  });

  test('Done is what asks, on both sheets', async () => {
    const r = goodSession();
    mockParams = { id: r.sessionId };
    pressDone(Recap());
    await tick(5000);
    expect(mockApple.asked).toBe(1);

    database().runSync("DELETE FROM sync_state WHERE key = 'review_asks'", []);
    const end = finishBook(USUAL - 10);
    expect(end.finished).toBe(true);
    mockParams = { id: 'b1', session: end.sessionId };
    pressDone(Finished());
    await tick(5000);
    expect(mockApple.asked).toBe(2);
  });
});

describe('never at launch or mid-session', () => {
  test('opening the app asks nothing, even for a good session logged just before it closed', async () => {
    // A fresh start: new modules, and a library whose newest session finished a book, well ahead of pace.
    let fresh!: { store: typeof import('../lib/store'); ask: typeof askForReview };
    jest.isolateModules(() => {
      fresh = { store: require('../lib/store'), ask: require('../lib/askReview').askForReview };
    });
    await fresh.store.boot();
    fresh.store.act((db) => {
      W.logSession(db, { id: 'x5', book_id: 'b1', at: '2026-12-20T03:00:00.000Z', date: '2026-12-19', start_page: 286, end_page: 296, seconds: 680 });
      W.logSession(db, { id: 'x6', book_id: 'b1', at: '2026-12-21T03:00:00.000Z', date: '2026-12-20', start_page: 296, end_page: 380, seconds: 84 * 40 });
    });
    await tick(60_000);
    expect(mockApple.asked).toBe(0);
    // Nothing says what the library was before that session, so even asking directly does nothing.
    const asked = fresh.ask('x6');
    await tick(5000);
    expect(await asked).toBe(false);
  });

  test('only the Logged and You finished it sheets can ask', () => {
    const root = path.join(__dirname, '..');
    const files = ['app', 'components', 'hooks', 'lib', 'screens'].flatMap((d) =>
      (fs.readdirSync(path.join(root, d), { recursive: true }) as string[]).filter((f) => /\.tsx?$/.test(f)).map((f) => path.join(d, f)),
    );
    const using = (word: string) => files.filter((f) => fs.readFileSync(path.join(root, f), 'utf8').includes(word)).sort();
    expect(using('askForReview(')).toEqual(['lib/askReview.ts', 'screens/Finished.tsx', 'screens/Recap.tsx']);
    expect(using('expo-store-review')).toEqual(['lib/askReview.ts']);
  });

  test('a timer started before the prompt is due stops it', async () => {
    const r = goodSession();
    const asked = askForReview(r.sessionId);
    A.startTimer('b1', book().current_page, 10, 380);
    await tick(5000);
    expect(await asked).toBe(false);
    A.discardTimer();
    expect(R.readAsks(database()).days).toEqual([]);
  });

  test('nor with the app in the background', async () => {
    const r = goodSession();
    mockApp.state = 'background';
    expect(await ask(r.sessionId)).toBe(false);
  });
});

describe('never after a session that was not good', () => {
  test('slower than usual, even when it finished the book', async () => {
    expect(await ask(read(20, USUAL + 20).sessionId)).toBe(false);
    act((db) => W.updateBook(db, 'b1', { current_page: 340 }));
    const r = read(40, USUAL + 20);
    expect(r.finished).toBe(true);
    expect(await ask(r.sessionId)).toBe(false);
    expect(mockApple.asked).toBe(0);
  });

  test('about the usual pace, or ahead by only a few seconds', async () => {
    expect(await ask(read(5, USUAL - 2).sessionId)).toBe(false);
  });

  test('one that looks mislogged: faster than anyone reads', async () => {
    expect(await ask(read(60, 2).sessionId)).toBe(false);
  });

  test('a finished book rated one or two stars', async () => {
    const r = finishBook();
    act((db) => W.updateBook(db, 'b1', { rating: 2 }));
    expect(await ask(r.sessionId)).toBe(false);
    act((db) => W.updateBook(db, 'b1', { rating: 3 }));
    expect(await ask(r.sessionId)).toBe(true);
  });

  test('a new reader, with fewer than five sessions behind them', async () => {
    act((db) => W.deleteSession(db, 'fifth'));
    rewind();
    expect(lib().sessions).toHaveLength(4);
    expect(await ask(goodSession().sessionId)).toBe(false);
  });
});

describe('a few times at most', () => {
  test('good sessions every week for five years: three asks, 120 days or more apart', async () => {
    const days: string[] = [];
    for (let week = 0; week < 260; week++) {
      rewind();
      // Each a little faster than the average so far, so every one is a good moment.
      const usual = lib().sessions.reduce((s, x) => s + (x.seconds ?? 0), 0) / lib().sessions.reduce((s, x) => s + x.pages, 0);
      const r = read(100, usual - 1);
      if (await ask(r.sessionId)) days.push(dayOf());
      later(7);
    }
    expect(mockApple.asked).toBe(3);
    expect(days).toHaveLength(3);
    expect(Date.parse(days[1]) - Date.parse(days[0])).toBeGreaterThanOrEqual(R.ASK_GAP * 864e5);
    expect(Date.parse(days[2]) - Date.parse(days[1])).toBeGreaterThanOrEqual(R.ASK_GAP * 864e5);
  });

  test('a no is not followed by another ask for 120 days', () => {
    const asks = { days: ['2027-01-01'], stopped: false };
    expect(R.mayAsk(asks, '2027-01-01')).toBe(false);
    expect(R.mayAsk(asks, addDays('2027-01-01', R.ASK_GAP - 1))).toBe(false);
    expect(R.mayAsk(asks, addDays('2027-01-01', R.ASK_GAP))).toBe(true);
  });

  test('a reader who reviewed is never prompted again: no ask falls outside the year Apple keeps quiet', () => {
    // Apple shows nothing until more than 365 days after a review, so a review at any of our asks covers the rest.
    expect(R.ASK_WINDOW).toBeLessThanOrEqual(365);
    expect(R.mayAsk({ days: ['2027-01-01'], stopped: false }, addDays('2027-01-01', 364))).toBe(true);
    for (const n of [365, 366, 1000, 5000]) expect(R.mayAsk({ days: ['2027-01-01'], stopped: false }, addDays('2027-01-01', n))).toBe(false);
  });

  test('a clock set back does not bring an ask forward', () => {
    expect(R.mayAsk({ days: ['2027-06-01'], stopped: false }, '2027-01-01')).toBe(false);
  });

  test('Done tapped twice asks once', async () => {
    const r = goodSession();
    const both = [askForReview(r.sessionId), askForReview(r.sessionId)];
    await tick(5000);
    expect((await Promise.all(both)).filter(Boolean)).toHaveLength(1);
    expect(mockApple.asked).toBe(1);
  });

  test('TestFlight and other platforms use up no ask; a failed prompt does, quietly', async () => {
    const r = goodSession();
    mockApple.available = false;
    expect(await ask(r.sessionId)).toBe(false);
    mockApple.available = true;
    mockApp.os = 'android';
    expect(await ask(r.sessionId)).toBe(false);
    expect(R.readAsks(database()).days).toEqual([]);
    mockApp.os = 'ios';
    mockApple.fails = true;
    expect(await ask(r.sessionId)).toBe(false);
    expect(R.readAsks(database()).days).toHaveLength(1);
  });
});

describe("Don't ask me again", () => {
  const toggle = () => elements(ReviewAsks()).find((e) => e.props.label === "Don't ask me again")!.props;

  test('switched on in Settings, nothing asks, however good the moment', async () => {
    expect(toggle().value).toBe(false);
    toggle().onChange(true);
    expect(toggle().value).toBe(true);
    const r = finishBook();
    expect(r.finished).toBe(true);
    expect(await ask(r.sessionId)).toBe(false);
    later(1000);
    expect(R.mayAsk(R.readAsks(database()), dayOf())).toBe(false);
  });

  test('switching it back off does not hand back used asks', () => {
    const db = memoryDb();
    for (const day of ['2027-01-01', '2027-05-01', '2027-09-01']) R.recordAsk(db, day);
    R.setStopped(db, true);
    R.setStopped(db, false);
    expect(R.readAsks(db).days).toHaveLength(3);
    expect(R.mayAsk(R.readAsks(db), '2027-12-30')).toBe(false);
  });

  test('an unreadable record means no asking', () => {
    const db = memoryDb();
    db.runSync("INSERT INTO sync_state (key, value) VALUES ('review_asks', 'oops')", []);
    expect(R.mayAsk(R.readAsks(db), '2027-01-01')).toBe(false);
  });
});

test('the count stays on the device: not queued for iCloud, not in an export', () => {
  const db = memoryDb();
  db.runSync('DELETE FROM sync_outbox', []);
  R.recordAsk(db, '2027-01-01');
  R.setStopped(db, true);
  expect(db.getAllSync('SELECT * FROM sync_outbox', [])).toEqual([]);
  expect(db.getAllSync("SELECT * FROM settings WHERE key LIKE '%review%'", [])).toEqual([]);
  const { readLibrary } = require('../lib/db/read');
  expect(JSON.stringify(exportLibrary(readLibrary(db)))).not.toContain('2027-01-01');
});
