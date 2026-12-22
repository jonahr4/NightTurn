// The quick picks on Where did you stop? (PR #40 review): each says in words why it is offered,
// and they come in page order so the list reads like the book.
import { describe, expect, test } from '@jest/globals';
import * as T from '../lib/timer';

const MIN = 60_000;
const base = (over: Partial<T.Live> = {}): T.Live => ({ ...T.startLive({ sessionId: 's1', bookId: 'b1', startPage: 100, lapPages: 10, par: 60 }, 0), ...over });

describe('stopSuggestions', () => {
  test('after laps: the last lap, a pace guess, then the end of this lap, in page order', () => {
    const l = base({ splits: [{ pages: 10, ms: 10 * MIN }], runningSince: 10 * MIN });
    const picks = T.stopSuggestions(l, 400, 15 * MIN);
    expect(picks).toEqual([
      { page: 110, label: 'Where your last lap ended' },
      { page: 115, label: 'About here, going by your pace' },
      { page: 120, label: 'The end of this lap' },
    ]);
  });

  test('before any lap there is no last lap to offer', () => {
    const picks = T.stopSuggestions(base({ runningSince: 0 }), 400, 0);
    expect(picks.map((p) => p.label)).toEqual(['The end of this lap']);
  });

  test('pages always rise down the list', () => {
    const l = base({ splits: [{ pages: 10, ms: 9 * MIN }, { pages: 10, ms: 9 * MIN }], runningSince: 18 * MIN });
    const pages = T.stopSuggestions(l, 400, 22 * MIN).map((p) => p.page);
    expect([...pages].sort((a, b) => a - b)).toEqual(pages);
  });
});
