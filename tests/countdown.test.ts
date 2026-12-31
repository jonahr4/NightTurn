// Start the clock counts 3, 2, 1 first: the ring fills a third a count, each count is felt, and the
// timer starts once, only when the count is over or skipped, and never after Cancel.
import { afterEach, beforeEach, describe, expect, jest, test } from '@jest/globals';
import type { ReactElement, ReactNode } from 'react';

type El = ReactElement<Record<string, any>>;

// There is no renderer in this project, so hooks are kept here from one draw to the next.
const mockHooks = { at: 0, slots: [] as any[], effects: [] as (() => void | (() => void))[] };
jest.mock('react', () => {
  const slot = (first: () => unknown) => {
    const i = mockHooks.at++;
    if (!(i in mockHooks.slots)) mockHooks.slots[i] = first();
    return i;
  };
  return {
    ...(jest.requireActual('react') as object),
    useEffect: (run: () => void) => void mockHooks.effects.push(run),
    useRef: (first: unknown) => mockHooks.slots[slot(() => ({ current: first }))],
    useState: (first: unknown) => {
      const i = slot(() => (typeof first === 'function' ? first() : first));
      return [mockHooks.slots[i], (v: unknown) => (mockHooks.slots[i] = v)];
    },
  };
});

const mockLog: string[] = [];
const mockRouter = { replace: (to: string | { pathname: string }) => void mockLog.push(`go ${typeof to === 'string' ? to : to.pathname}`), navigate: () => {} };
const mockPending: { current: null | { bookId: string; page: number; pages: number; size: number; unit: string; percent: number } } = { current: null };
const mockStart = jest.fn();
let mockFail = false;
let mockLive: object | null = null;
const mockApp: { heard: ((s: string) => void) | null } = { heard: null };
const mockBook = { id: 'b1', title: 'Red Rising', author: 'Pierce Brown', cover: 'ol:8407136', total_pages: 380, current_page: 286, shelf: 'current' };

jest.mock('@shopify/flash-list', () => ({ FlashList: () => null }));
jest.mock('expo-keep-awake', () => ({ activateKeepAwakeAsync: () => Promise.resolve(), deactivateKeepAwake: () => Promise.resolve() }));
jest.mock('expo-router', () => ({ useRouter: () => mockRouter, useLocalSearchParams: () => ({}) }));
jest.mock('react-native-web/dist/exports/useWindowDimensions', () => ({ __esModule: true, default: () => ({ width: 390, height: 844, fontScale: 1 }) }));
jest.mock('react-native-reanimated', () => ({
  __esModule: true,
  default: { View: () => null, createAnimatedComponent: (C: unknown) => C },
  Easing: { inOut: () => 0, out: () => 0, cubic: 0 },
  ReduceMotion: { System: 'system' },
  useAnimatedProps: (f: () => object) => f(),
  useAnimatedStyle: (f: () => object) => f(),
  useSharedValue: (first: number) => jest.requireMock<{ useRef: (x: unknown) => { current: { value: number } } }>('react').useRef({ value: first }).current,
  // Every animation is already where it is going.
  withTiming: (to: number) => to,
}));
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 34, left: 0, right: 0 }) }));
jest.mock('react-native-web/dist/exports/Keyboard', () => ({ __esModule: true, default: { dismiss: () => {} } }));
jest.mock('react-native-web/dist/exports/AccessibilityInfo', () => ({ __esModule: true, default: { announceForAccessibility: (t: string) => void mockLog.push(`say ${t}`) } }));
jest.mock('react-native-web/dist/exports/AppState', () => ({
  __esModule: true,
  default: { addEventListener: (_: string, f: (s: string) => void) => { mockApp.heard = f; return { remove: () => { mockApp.heard = null; } }; } },
}));
jest.mock('../components/controls', () => ({ Button: () => null, Field: () => null, IconButton: () => null, Segments: () => null }));
jest.mock('../components/forms', () => ({ PageField: () => null, pageValue: (p: number) => ({ text: String(p), unit: 'page' }), readPage: (v: { text: string }) => Number(v.text) }));
jest.mock('../components/Cover', () => ({ Cover: () => null }));
jest.mock('../components/ClockFace', () => ({ ClockFace: () => null, ringSize: () => 0 }));
jest.mock('../components/Icon', () => ({ Icon: () => null }));
jest.mock('../components/LapSize', () => ({ LapSize: () => null }));
jest.mock('../components/layout', () => ({ COLUMN: 640, Empty: () => null, Figures: () => null, Meter: () => null, Section: () => null, Sheet: () => null }));
jest.mock('../components/Press', () => ({ Press: () => null }));
jest.mock('../components/Text', () => ({ Text: () => null }));
jest.mock('../hooks', () => ({
  useClose: () => () => {},
  useNow: () => 0,
  useAttempt: () => {
    const [error, setError] = jest.requireMock<{ useState: (x: string) => [string, (v: string) => void] }>('react').useState('');
    return { error, attempt: (f: () => void) => { try { setError(''); f(); } catch (e) { setError((e as Error).message); } } };
  },
}));
jest.mock('../lib/actions', () => ({
  changeLapSize: () => {},
  discardTimer: () => {},
  nudgeLap: () => {},
  pauseForNote: () => false,
  pauseTimer: () => {},
  recordLap: () => {},
  restartLap: () => {},
  resumeTimer: () => {},
  undoLap: () => {},
  verdictWords: () => '',
  startTimer: (...a: unknown[]) => {
    if (mockFail) throw new Error('The library is locked.');
    mockLog.push('start');
    mockStart(...a);
    mockLive = {};
  },
}));
jest.mock('../lib/confirm', () => ({ confirmDestructive: () => {} }));
jest.mock('../lib/haptics', () => ({ haptic: { tap: () => void mockLog.push('light'), lap: () => void mockLog.push('medium') } }));
jest.mock('../lib/store', () => ({
  useLib: () => ({ books: [mockBook], sessions: [], notes: [], hidden: [], settings: { lap_pages: 10 } }),
  useLive: () => mockLive,
  useBook: (id: string | undefined) => (id === mockBook.id ? mockBook : undefined),
  useStore: Object.assign((pick: (s: object) => unknown) => pick({ pending: mockPending.current, verdict: null, lib: { settings: {} } }), {
    setState: (s: { pending: typeof mockPending.current }) => {
      mockPending.current = s.pending;
    },
  }),
}));
jest.mock('../theme', () => ({ CHROME_SCALE: 1.4, TARGET: 44, radius: {}, space: {}, useColors: () => ({}) }));
/* eslint-disable import/first */
import { Circle } from 'react-native-svg';
import { Countdown } from '../components/Countdown';
import { COUNT_MS, ringFill, SKIP_AFTER_MS, startCountdown, WAIT_MS } from '../lib/countdown';
import Start from '../screens/Start';
import Timer from '../screens/Timer';
/* eslint-enable import/first */

function elements(node: ReactNode): El[] {
  if (Array.isArray(node)) return node.flatMap(elements);
  if (!node || typeof node !== 'object' || !('props' in node)) return [];
  const el = node as El;
  return [el, ...elements(el.props.children), ...elements(el.props.footer)];
}

beforeEach(() => {
  jest.useFakeTimers();
  mockHooks.slots = [];
  mockLog.length = 0;
  mockStart.mockClear();
  mockFail = false;
  mockLive = null;
  mockPending.current = null;
  mockApp.heard = null;
});
afterEach(() => {
  jest.useRealTimers();
});

describe('the count', () => {
  const begin = () => startCountdown({ onCount: (n) => mockLog.push(String(n)), onDone: () => mockLog.push('done') });

  test('goes 3, 2, 1, a second each, felt on every count and firmer on the last, and only then is done', () => {
    begin();
    expect(mockLog).toEqual(['light', '3']);
    jest.advanceTimersByTime(COUNT_MS - 1);
    expect(mockLog).toEqual(['light', '3']);
    jest.advanceTimersByTime(1);
    expect(mockLog).toEqual(['light', '3', 'light', '2']);
    jest.advanceTimersByTime(COUNT_MS);
    expect(mockLog).toEqual(['light', '3', 'light', '2', 'medium', '1']);
    jest.advanceTimersByTime(COUNT_MS - 1);
    expect(mockLog).not.toContain('done');
    jest.advanceTimersByTime(1);
    expect(mockLog).toEqual(['light', '3', 'light', '2', 'medium', '1', 'done']);
    jest.advanceTimersByTime(60_000);
    expect(mockLog).toHaveLength(7);
  });

  test('fills the ring by a third a count, and all of it on the last', () => {
    expect([ringFill(3), ringFill(2), ringFill(1)]).toEqual([1 / 3, 2 / 3, 1]);
  });

  test('holds each count for a full second, so 3, 2, 1 is three seconds', () => {
    begin();
    jest.advanceTimersByTime(COUNT_MS * 3 - 1);
    expect(mockLog).not.toContain('done');
    jest.advanceTimersByTime(1);
    expect(mockLog.at(-1)).toBe('done');
  });

  test('a skip is done at once, once, with no counts after it', () => {
    const count = begin();
    jest.advanceTimersByTime(1200);
    count.skip();
    count.skip();
    jest.advanceTimersByTime(60_000);
    expect(mockLog).toEqual(['light', '3', 'light', '2', 'done']);
  });

  test('the second half of a double tap on Start does not skip', () => {
    const count = begin();
    jest.advanceTimersByTime(SKIP_AFTER_MS - 1);
    count.skip();
    expect(mockLog).toEqual(['light', '3']);
    jest.advanceTimersByTime(1);
    count.skip();
    expect(mockLog).toEqual(['light', '3', 'done']);
  });

  test('cancelled, it is never done and nothing more is felt', () => {
    const count = begin();
    jest.advanceTimersByTime(1500);
    count.cancel();
    count.skip();
    count.finish();
    jest.advanceTimersByTime(60_000);
    expect(mockLog).toEqual(['light', '3', 'light', '2']);
  });
});

/** The countdown on its own, mounted, and what it draws at any moment. */
function countdown() {
  const onDone = jest.fn();
  const draw = () => {
    mockHooks.at = 0;
    mockHooks.effects = [];
    return elements(Countdown({ title: 'Red Rising', book: mockBook, onDone }));
  };
  draw();
  const unmount = mockHooks.effects[0]() as () => void;
  return {
    onDone,
    unmount,
    ring: () => {
      const arc = draw().filter((e) => e.type === Circle)[1].props;
      return 1 - arc.animatedProps.strokeDashoffset / arc.strokeDasharray[0];
    },
    /** The numbers that can be seen, with how strongly. */
    numbers: () => {
      const digits = draw().filter((e) => e.props.turn);
      return digits
        .map((e) => ({ n: e.props.count, seen: elements((e.type as (p: object) => ReactNode)(e.props))[0].props.style.at(-1).opacity }))
        .filter((d) => d.seen > 0);
    },
    press: (what: string) => draw().find((e) => e.props.title === what || e.props.accessibilityLabel === what)!.props.onPress(),
  };
}

describe('what is drawn', () => {
  test('waits for the screen to come up, then counts', () => {
    const d = countdown();
    expect(d.numbers()).toEqual([]);
    jest.advanceTimersByTime(WAIT_MS - 1);
    expect(d.numbers()).toEqual([]);
    jest.advanceTimersByTime(1);
    expect(d.numbers()).toEqual([{ n: 3, seen: 1 }]);
  });

  test('one number at a time in a ring a third, two thirds, then all full, each number read out', () => {
    const d = countdown();
    jest.advanceTimersByTime(WAIT_MS);
    for (const n of [3, 2, 1] as const) {
      expect(d.numbers()).toEqual([{ n, seen: 1 }]);
      expect(d.ring()).toBeCloseTo(ringFill(n));
      expect(mockLog.at(-1)).toBe(`say ${n}`);
      jest.advanceTimersByTime(COUNT_MS);
    }
    expect(d.onDone).toHaveBeenCalledTimes(1);
  });

  test('a tap anywhere starts now', () => {
    const d = countdown();
    jest.advanceTimersByTime(WAIT_MS + 500);
    d.press('Start now');
    expect(d.onDone).toHaveBeenCalledTimes(1);
  });

  test('locking the phone or leaving the app starts now; a glance at Control Center does not', () => {
    const d = countdown();
    mockApp.heard!('inactive');
    expect(d.onDone).not.toHaveBeenCalled();
    mockApp.heard!('background');
    jest.advanceTimersByTime(60_000);
    expect(d.onDone).toHaveBeenCalledTimes(1);
  });

  test('pulling the sheet down stops it for good', () => {
    const d = countdown();
    jest.advanceTimersByTime(WAIT_MS + 1500);
    d.unmount();
    jest.advanceTimersByTime(60_000);
    expect(d.onDone).not.toHaveBeenCalled();
    expect(mockApp.heard).toBeNull();
  });
});

describe('Start reading', () => {
  const screen = () => {
    mockHooks.at = 0;
    const form = Start() as El;
    return elements((form.type as (p: object) => ReactNode)(form.props));
  };
  const press = () => screen().find((e) => e.props.title === 'Start the clock')!.props.onPress();
  const timer = () => {
    mockHooks.at = 0;
    mockHooks.slots = [];
    mockHooks.effects = [];
    return elements(Timer() as ReactNode);
  };
  const counting = () => timer().find((e) => e.type === Countdown);

  test('Start the clock opens the timer screen and starts nothing yet', () => {
    press();
    expect(mockPending.current).toMatchObject({ bookId: 'b1', page: 286, pages: 380, size: 10 });
    expect(mockLog).toEqual(['go /timer']);
    expect(mockStart).not.toHaveBeenCalled();
  });

  test('the countdown is on the timer screen, and the clock starts only when it ends', () => {
    press();
    expect(counting()!.props).toMatchObject({ title: 'Red Rising', book: mockBook });
    counting()!.props.onDone();
    expect(mockLog).toEqual(['go /timer', 'start']);
    expect(mockStart).toHaveBeenCalledWith('b1', 286, 10, 380, { unit: 'page', percent: 3 });
    expect(mockPending.current).toBeNull();
  });

  test('a page that cannot be started from is refused before any countdown', () => {
    screen().find((e) => e.props.label === 'Starting from')!.props.onChange({ text: '380', unit: 'page' });
    press();
    expect(mockPending.current).toBeNull();
    expect(mockLog).toEqual([]);
    expect(screen().find((e) => e.props.color === 'bad')!.props.children).toBe("That's the last page. Start from an earlier one.");
  });

  test('if the timer cannot be saved, the form comes back and says why', () => {
    press();
    mockFail = true;
    counting()!.props.onDone();
    expect(mockPending.current).toBeNull();
    expect(mockLog).toEqual(['go /timer', 'go /start']);
    expect(mockStart).not.toHaveBeenCalled();
  });
});
