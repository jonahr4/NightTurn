// The quick picks on Where did you stop? speak the unit the laps are in: pages after page laps,
// percent after percent laps, never both in one row (PR #63 review).
import { beforeEach, describe, expect, jest, test } from '@jest/globals';
import type { ReactElement, ReactNode } from 'react';
import * as T from '../lib/timer';

type El = ReactElement<Record<string, any>>;

// There is no renderer in this project, so state is kept here from one draw to the next.
const mockHooks = { at: 0, slots: [] as any[] };
jest.mock('react', () => ({
  ...(jest.requireActual('react') as object),
  useState: (initial: unknown) => {
    const i = mockHooks.at++;
    if (!(i in mockHooks.slots)) mockHooks.slots[i] = typeof initial === 'function' ? initial() : initial;
    return [mockHooks.slots[i], (v: unknown) => (mockHooks.slots[i] = v)];
  },
  useRef: (current: unknown) => ({ current }),
  useEffect: () => {},
}));

let mockLive: T.Live;
let mockTotal = 0;
jest.mock('expo-router', () => ({ useRouter: () => ({}) }));
jest.mock('../components/controls', () => ({ Button: () => null, Field: () => null }));
jest.mock('../components/forms', () => ({ PageField: () => null, pageValue: (p: number | null) => ({ text: p === null ? '' : String(p), unit: 'page' }), readPage: () => 0 }));
jest.mock('../components/Icon', () => ({ Icon: () => null }));
jest.mock('../components/layout', () => ({ Sheet: () => null }));
jest.mock('../components/Press', () => ({ Press: () => null }));
jest.mock('../components/Text', () => ({ Text: () => null }));
jest.mock('../hooks', () => ({ useAttempt: () => ({ error: '', attempt: (f: () => void) => f() }), useClose: () => () => {} }));
jest.mock('../lib/actions', () => ({ pauseTimer: () => {}, resumeTimer: () => {}, stopTimer: () => {} }));
jest.mock('../lib/haptics', () => ({ haptic: { select: () => {} } }));
jest.mock('../lib/store', () => ({
  useBook: () => ({ id: 'b1', total_pages: mockTotal }),
  useStore: (pick: (s: object) => unknown) => pick({ live: mockLive }),
}));
jest.mock('../theme', () => ({ radius: {}, space: {}, useColors: () => ({}) }));
/* eslint-disable import/first */
import Stop from '../screens/Stop';
/* eslint-enable import/first */

const MIN = 60_000;

/** Every element drawn, with the screen's own QuickPicks drawn too. */
function elements(node: ReactNode): El[] {
  if (Array.isArray(node)) return node.flatMap(elements);
  if (!node || typeof node !== 'object' || !('props' in node)) return [];
  const el = node as El;
  const own = typeof el.type === 'function' && el.type.name === 'QuickPicks' ? elements((el.type as (p: object) => ReactNode)(el.props)) : [];
  return [el, ...own, ...elements(el.props.children)];
}
function draw() {
  mockHooks.at = 0;
  return elements(Stop());
}
const rows = (els = draw()) => els.filter((e) => e.props.accessibilityRole === 'radio');
const spoken = () => rows().map((r) => r.props.accessibilityLabel);
/** The words in each row, left to right. */
const read = () => rows().map((r) => elements(r.props.children).map((e) => e.props.children).filter((c) => typeof c === 'string' || typeof c === 'number'));

/** Ten pages past `start` after one lap, five minutes into the next at a minute a page. */
function after(start: number, total: number, lapPercent: number | null = null) {
  const now = Date.now();
  mockTotal = total;
  mockLive = { ...T.startLive({ sessionId: 's1', bookId: 'b1', startPage: start, lapPages: 10, lapPercent, par: 60 }, now - 15 * MIN), splits: [{ pages: 10, ms: 10 * MIN }], accumMs: 5 * MIN, runningSince: null };
}

beforeEach(() => {
  mockHooks.slots = [];
});

const field = (els = draw()) => els.find((e) => e.props.label === 'Stopped on')!.props.value;
const selected = () => rows().map((r) => r.props.accessibilityState.selected);

describe('quick picks', () => {
  test('page laps: the page and why it is offered, with no percentage seen or read out', () => {
    after(100, 250);
    expect(read()).toEqual([
      ['Page', 110, 'Where your last lap ended'],
      ['Page', 115, 'About here, going by your pace'],
      ['Page', 120, 'The end of this lap'],
    ]);
    expect(spoken()).toEqual(['Page 110. Where your last lap ended', 'Page 115. About here, going by your pace', 'Page 120. The end of this lap']);
  });

  test('percent laps: the same places in percent, with no page seen or read out', () => {
    after(100, 250, 4);
    expect(read()).toEqual([
      ['At', '44%', 'Where your last lap ended'],
      ['At', '46%', 'About here, going by your pace'],
      ['At', '48%', 'The end of this lap'],
    ]);
    expect(spoken()).toEqual(['44%. Where your last lap ended', '46%. About here, going by your pace', '48%. The end of this lap']);
  });

  test('percent laps: only the last page reads 100%, and no pick goes past it', () => {
    after(989, 1000, 1); // 999, then 1000
    expect(read().map((r) => r[1])).toEqual(['99%', '100%']);
  });

  test('a book with no page count is picked in pages, even if percent laps were asked for', () => {
    after(100, 0, 5);
    expect(read().map((r) => r.slice(0, 2))).toEqual([['Page', 110], ['Page', 115], ['Page', 120]]);
  });

  test('tapping a pick fills the field in the same unit and marks that row', () => {
    after(100, 250);
    rows()[1].props.onPress();
    expect(field()).toEqual({ text: '115', unit: 'page' });
    expect(selected()).toEqual([false, true, false]);

    mockHooks.slots = [];
    after(100, 250, 4);
    rows()[1].props.onPress();
    expect(field()).toEqual({ text: '46', unit: 'percent' });
    expect(selected()).toEqual([false, true, false]);
  });
});
