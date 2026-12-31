// A lap just recorded must be in view. The list runs newest first, so that means its top:
// FlashList must not hold the previous lap in place, and a new lap brings a scrolled list back up.
import { beforeEach, describe, expect, jest, test } from '@jest/globals';
import type { ReactElement, ReactNode } from 'react';
import * as T from '../lib/timer';

type El = ReactElement<Record<string, any>>;

// There is no renderer in this project, so refs and effects are kept here from one draw to the next.
const mockHooks = { at: 0, slots: [] as any[], effects: [] as (() => void)[] };
jest.mock('react', () => ({
  ...(jest.requireActual('react') as object),
  useRef: (initial: unknown) => (mockHooks.slots[mockHooks.at++] ??= { current: initial }),
  useEffect: (effect: () => void, deps: unknown[]) => {
    const i = mockHooks.at++;
    const before = mockHooks.slots[i] as unknown[] | undefined;
    if (!before || deps.some((d, n) => !Object.is(d, before[n]))) mockHooks.effects.push(effect);
    mockHooks.slots[i] = deps;
  },
}));

let mockLive: T.Live | null = null;
jest.mock('@shopify/flash-list', () => ({ FlashList: function FlashList() { return null; } }));
jest.mock('expo-keep-awake', () => ({ activateKeepAwakeAsync: () => Promise.resolve(), deactivateKeepAwake: () => Promise.resolve() }));
jest.mock('expo-router', () => ({ useRouter: () => ({}) }));
// The Node preset compiles react-native's exports to react-native-web's own modules.
jest.mock('react-native-web/dist/exports/useWindowDimensions', () => ({ __esModule: true, default: () => ({ width: 390, height: 844 }) }));
jest.mock('react-native-reanimated', () => ({ __esModule: true, default: { View: () => null }, ReduceMotion: {} }));
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0 }) }));
jest.mock('../components/Countdown', () => ({ Countdown: () => null }));
jest.mock('../components/controls', () => ({ Button: () => null, IconButton: () => null, Segments: () => null }));
jest.mock('../components/Icon', () => ({ Icon: () => null }));
jest.mock('../components/layout', () => ({ COLUMN: 600, Empty: () => null, Figures: () => null }));
jest.mock('../components/Press', () => ({ Press: () => null }));
jest.mock('../components/Text', () => ({ Text: () => null }));
jest.mock('../hooks', () => ({ useAttempt: () => ({ error: '', attempt: (f: () => void) => f() }), useClose: () => () => {}, useNow: () => 0 }));
jest.mock('../lib/actions', () => ({}));
jest.mock('../lib/confirm', () => ({}));
jest.mock('../lib/store', () => ({
  useBook: () => ({ title: 'Middlemarch', total_pages: 800 }),
  useLive: () => mockLive,
  useStore: (pick: (s: object) => unknown) => pick({ verdict: null, lib: { settings: {} } }),
}));
jest.mock('../theme', () => ({ CHROME_SCALE: 1, radius: {}, space: {}, useColors: () => ({}) }));
/* eslint-disable import/first */
import { FlashList } from '@shopify/flash-list';
import Timer from '../screens/Timer';
/* eslint-enable import/first */

const MIN = 60_000;
const scrollToOffset = jest.fn();

function elements(node: ReactNode): El[] {
  if (Array.isArray(node)) return node.flatMap(elements);
  if (!node || typeof node !== 'object' || !('props' in node)) return [];
  const el = node as El;
  return [el, ...elements(el.props.children)];
}

/** Draw the timer, attach the list's ref, then run the effects, in the order React does. */
function draw(live: T.Live | null): El | undefined {
  mockLive = live;
  mockHooks.at = 0;
  const list = elements(Timer()).find((e) => e.type === (FlashList as unknown));
  if (list?.props.ref) list.props.ref.current = { scrollToOffset };
  mockHooks.effects.splice(0).forEach((run) => run());
  return list;
}

// Starts at 1, not 0: the timer reads a zero start time as paused.
const start = () => T.startLive({ sessionId: 's1', bookId: 'b1', startPage: 100, lapPages: 10, par: 60 }, 1);
const lap = (l: T.Live, at: number) => T.lap(l, 800, [], at)!.live;
const withLaps = (n: number) => Array.from({ length: n }).reduce<T.Live>((l, _, i) => lap(l, (i + 1) * 10 * MIN), start());

beforeEach(() => {
  mockHooks.slots = [];
  mockHooks.effects = [];
  scrollToOffset.mockClear();
});

describe('the lap just recorded is in view', () => {
  test('it is the top row, and the list does not hold the previous lap in its place', () => {
    const list = draw(withLaps(2))!;
    expect(list.props.data.map((s: { n: number }) => s.n)).toEqual([2, 1]);
    expect(list.props.maintainVisibleContentPosition).toEqual({ disabled: true });
  });

  test.each([1, 2, 8])('tapping Lap with %i already recorded scrolls the list to the top once', (n) => {
    const before = withLaps(n);
    draw(before);
    expect(scrollToOffset).not.toHaveBeenCalled();
    draw(lap(before, 200 * MIN));
    expect(scrollToOffset).toHaveBeenCalledTimes(1);
    expect(scrollToOffset).toHaveBeenCalledWith({ offset: 0, animated: false });
  });

  test('a clock tick, pause, resume and undo leave the list where it was scrolled', () => {
    const live = withLaps(8);
    draw(live);
    draw(live);
    const paused = T.pause(live, 81 * MIN);
    draw(paused);
    const resumed = T.resume(paused, 90 * MIN);
    draw(resumed);
    draw(T.undoLap(resumed, 91 * MIN));
    expect(scrollToOffset).not.toHaveBeenCalled();
  });

  test('a lap after pause and resume, or after an undo, still scrolls', () => {
    const resumed = T.resume(T.pause(withLaps(8), 81 * MIN), 90 * MIN);
    draw(resumed);
    draw(lap(resumed, 95 * MIN));
    expect(scrollToOffset).toHaveBeenCalledTimes(1);
    const undone = T.undoLap(lap(resumed, 95 * MIN), 96 * MIN);
    draw(undone);
    draw(lap(undone, 99 * MIN));
    expect(scrollToOffset).toHaveBeenCalledTimes(2);
  });
});
