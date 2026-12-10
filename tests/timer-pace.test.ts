// The timer's "Seconds a page" figure. It used to divide the running lap's time by the
// whole lap's target, so two minutes into a 10-page lap it claimed 12 s a page for
// pages not yet read. It must only count pages actually read: the finished laps.
import { describe, expect, test } from '@jest/globals';
import * as T from '../lib/timer';

const MIN = 60_000;
const base = (over: Partial<T.Live> = {}): T.Live => ({ ...T.startLive({ sessionId: 's1', bookId: 'b1', startPage: 100, lapPages: 10, par: 60 }, 0), ...over });

describe('livePace', () => {
  test('happy path: finished laps only, in seconds a page', () => {
    const l = base({ splits: [{ pages: 10, ms: 10 * MIN }, { pages: 10, ms: 8 * MIN }], runningSince: 18 * MIN });
    expect(T.livePace(l)).toBeCloseTo(54);
  });

  test('is null before the first lap, however long the running lap has gone', () => {
    expect(T.livePace(base())).toBeNull();
    expect(T.livePace(base({ accumMs: 5 * MIN }))).toBeNull();
  });

  test('ignores the running lap: a long unfinished lap does not change it', () => {
    const l = base({ splits: [{ pages: 10, ms: 10 * MIN }], runningSince: 10 * MIN, accumMs: 30 * MIN });
    expect(T.livePace(l)).toBeCloseTo(60);
  });

  test('a short last lap counts its real pages, not the lap size', () => {
    const l = base({ splits: [{ pages: 10, ms: 10 * MIN }, { pages: 4, ms: 4 * MIN }] });
    expect(T.livePace(l)).toBeCloseTo(60);
  });

  test('paused timers report the same figure as running ones', () => {
    const l = base({ splits: [{ pages: 10, ms: 9 * MIN }] });
    expect(T.livePace(T.pause(l, 20 * MIN))).toBeCloseTo(T.livePace(l)!);
  });

  test('laps with zero pages (corrupt rows) never divide by zero', () => {
    expect(T.livePace(base({ splits: [{ pages: 0, ms: MIN }] }))).toBeNull();
  });

  test('after undoing the only lap it goes back to null', () => {
    const l = base({ splits: [{ pages: 10, ms: 10 * MIN }] });
    expect(T.livePace(T.undoLap(l, 11 * MIN))).toBeNull();
  });
});
