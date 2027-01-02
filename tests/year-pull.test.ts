// Pulling the year calendar past January or December to reach the year beside it: how the ring
// fills, when it is felt, where letting go lands, and the years it stops at.
import { beforeEach, describe, expect, jest, test } from '@jest/globals';
import { createElement } from 'react';
import { isArmed, letGo, PULL_FULL, pulledPast, pullFill, turnOn, yearHint, yearsBeside } from '../lib/yearPull';
import { draw, forget, type El } from './helpers/draw';

const mockFelt: string[] = [];
const mockScrolls: number[] = [];
jest.mock('react', () => ({ ...(jest.requireActual('react') as object), ...jest.requireActual<typeof import('./helpers/draw')>('./helpers/draw').hooks }));
jest.mock('react-native-reanimated', () => {
  const { hooks } = jest.requireActual<typeof import('./helpers/draw')>('./helpers/draw');
  return {
    __esModule: true,
    default: { View: 'AnimatedView', ScrollView: 'AnimatedScrollView', createAnimatedComponent: (c: unknown) => c },
    ReduceMotion: {},
    useAnimatedProps: (read: () => object) => read(),
    useAnimatedScrollHandler: (handlers: object) => handlers,
    useAnimatedStyle: (read: () => object) => read(),
    useReducedMotion: () => false,
    useSharedValue: (value: unknown) => (hooks.useRef({ value }) as { current: object }).current,
    withSpring: (to: number) => to,
    withTiming: (to: number) => to,
  };
});
jest.mock('react-native-worklets', () => ({ scheduleOnRN: (run: (...a: unknown[]) => void, ...args: unknown[]) => run(...args) }));
jest.mock('react-native-web/dist/exports/AccessibilityInfo', () => ({ __esModule: true, default: { announceForAccessibility: () => {} } }));
jest.mock('../theme', () => ({ space: {}, useColors: () => ({}) }));
jest.mock('../lib/haptics', () => ({ haptic: { lap: () => mockFelt.push('full'), select: () => {} } }));
jest.mock('../components/Pager', () => ({ Pager: () => null }));
jest.mock('../components/Press', () => ({ Press: () => null }));
jest.mock('../components/Text', () => ({ Text: 'Text' }));
jest.mock('../components/charts', () => ({ HeatCell: () => null, heatLevel: () => 1, sessionLevel: () => 1 }));
/* eslint-disable import/first */
import { Calendar } from '../components/Calendar';
import { YearBadge } from '../components/YearBadge';
/* eslint-enable import/first */

describe('the rules', () => {
  test('the grid is past its edge only outside its own ends', () => {
    expect(pulledPast(-30, 1325, 350)).toBe(-30);
    expect(pulledPast(0, 1325, 350)).toBe(0);
    expect(pulledPast(500, 1325, 350)).toBe(0);
    expect(pulledPast(975, 1325, 350)).toBe(0);
    expect(pulledPast(1000, 1325, 350)).toBe(25);
    // A screen wider than the year has both ends at zero.
    expect(pulledPast(12, 1325, 1400)).toBe(12);
  });

  test('the ring fills evenly with the pull, on its own side only, and stops at full', () => {
    expect(pullFill(-PULL_FULL / 4, -1)).toBe(0.25);
    expect(pullFill(-PULL_FULL / 2, -1)).toBe(0.5);
    expect(pullFill(PULL_FULL, 1)).toBe(1);
    expect(pullFill(PULL_FULL * 2, 1)).toBe(1);
    expect(pullFill(PULL_FULL, -1)).toBe(0);
    expect(pullFill(-PULL_FULL, 1)).toBe(0);
  });

  test('full is felt once, not again for a finger wavering on the line', () => {
    let armed = false;
    let felt = 0;
    for (const fill of [0.5, 0.99, 1, 0.97, 1, 0.9, 1, 0.5, 1]) {
      const now = isArmed(armed, fill);
      if (now && !armed) felt++;
      armed = now;
    }
    expect(felt).toBe(2);
  });

  test('letting go turns only with the ring full and a year there', () => {
    expect(turnOn(-PULL_FULL + 1, true, true)).toBe(0);
    expect(turnOn(-PULL_FULL, true, true)).toBe(-1);
    expect(turnOn(PULL_FULL, true, true)).toBe(1);
    expect(turnOn(-PULL_FULL, false, true)).toBe(0);
    expect(turnOn(PULL_FULL, true, false)).toBe(0);
  });

  test('once let go the badge only goes back', () => {
    expect(letGo(-40, -55)).toBe(-40);
    expect(letGo(-40, -10)).toBe(-10);
    expect(letGo(-40, 5)).toBe(0);
    expect(letGo(40, 55)).toBe(40);
    expect(letGo(40, 10)).toBe(10);
    expect(Math.abs(letGo(0, -30))).toBe(0);
    expect(letGo(0, 30)).toBe(0);
  });

  test('years run from the first one read to this one', () => {
    expect(yearsBeside(2027, '2025-06-01', '2027-01-02')).toEqual({ before: 2026, after: null });
    expect(yearsBeside(2026, '2025-06-01', '2027-01-02')).toEqual({ before: 2025, after: 2027 });
    expect(yearsBeside(2025, '2025-06-01', '2027-01-02')).toEqual({ before: null, after: 2026 });
    expect(yearsBeside(2027, '', '2027-01-02')).toEqual({ before: null, after: null });
  });

  test('the line under the grid names the year and the way out of it', () => {
    expect(yearHint(2027, 2026, null)).toBe('2027, pull past January for 2026');
    expect(yearHint(2026, null, 2027)).toBe('2026, pull past December for 2027');
    expect(yearHint(2026, 2025, 2027)).toBe('2026, pull past either end for more');
    expect(yearHint(2027, null, null)).toBe('2027, swipe to look back');
  });
});

describe('the calendar', () => {
  const WIDTH = 350;
  const CONTENT = 1325;
  const weeksPicked: (string | null)[] = [];
  let first = '2026-03-01';
  const view = () => {
    const el = createElement(Calendar, { mode: 'year', lens: 'pages', perDay: new Map([['2026-12-27', 20]]), today: '2027-01-02', first, selected: null, onSelect: () => {}, onWeek: (w: string | null) => weeksPicked.push(w) });
    const all = draw(el, (ref) => { ref.current = { scrollTo: ({ x }: { x: number }) => mockScrolls.push(x) }; });
    const outer = all.find((e) => e.props.onLayout);
    if (!all.some((e) => e.type === ('AnimatedScrollView' as unknown))) {
      outer!.props.onLayout({ nativeEvent: { layout: { width: WIDTH } } });
      return draw(el, (ref) => { ref.current = { scrollTo: ({ x }: { x: number }) => mockScrolls.push(x) }; });
    }
    return all;
  };
  const scroller = (all: El[]) => all.find((e) => e.type === ('AnimatedScrollView' as unknown))!;
  const badges = (all: El[]) => all.filter((e) => e.type === YearBadge).map((e) => [e.props.year, e.props.side]);
  const year = () => scroller(view()).key;
  const at = (x: number) => ({ contentOffset: { x }, contentSize: { width: CONTENT }, layoutMeasurement: { width: WIDTH } });
  /** A finger drags the grid through these offsets and lets go at the last. */
  const pull = (...xs: number[]) => {
    const on = scroller(view()).props.onScroll;
    on.onBeginDrag(at(0));
    for (const x of xs) on.onScroll(at(x));
    on.onEndDrag(at(xs[xs.length - 1]));
  };
  const END = CONTENT - WIDTH;

  beforeEach(() => {
    forget();
    first = '2026-03-01';
    for (const list of [mockFelt, mockScrolls, weeksPicked]) list.length = 0;
  });

  test('opens on this year, with last year waiting before it and nothing after', () => {
    expect(year()).toBe('2027');
    expect(badges(view())).toEqual([[2026, -1]]);
  });

  test('a full pull past January goes to last year, opened at December, felt once', () => {
    pull(-20, -50, -PULL_FULL, -80);
    expect(year()).toBe('2026');
    expect(mockFelt).toEqual(['full']);
    expect(weeksPicked).toEqual([null]);
    scroller(view()).props.onContentSizeChange(CONTENT);
    expect(mockScrolls).toEqual([END]);
    expect(badges(view())).toEqual([[2027, 1]]);
  });

  test('and a full pull past December comes back, opened at January', () => {
    pull(-80);
    pull(END + 30, END + 80);
    expect(year()).toBe('2027');
    scroller(view()).props.onContentSizeChange(CONTENT);
    expect(mockScrolls).toEqual([0]);
  });

  test('let go short of full, or eased back first, the year stays', () => {
    pull(-20, -60);
    expect(mockFelt).toEqual([]);
    pull(-80, -30);
    expect(year()).toBe('2027');
    expect(mockFelt).toEqual(['full']);
  });

  test('a fling that bounces off the end is not a pull', () => {
    pull(400, 200);
    const on = scroller(view()).props.onScroll;
    on.onScroll(at(-90));
    on.onScroll(at(0));
    expect(year()).toBe('2027');
    expect(mockFelt).toEqual([]);
  });

  test('scrolling within the year changes nothing', () => {
    pull(100, 600, END, 300);
    expect(year()).toBe('2027');
    expect(mockFelt).toEqual([]);
  });

  test('the future and the years before the first read cannot be pulled to', () => {
    pull(END + 200);
    expect(year()).toBe('2027');
    pull(-80);
    mockFelt.length = 0;
    pull(-200);
    expect(year()).toBe('2026');
    expect(mockFelt).toEqual([]);
  });

  test('VoiceOver has the same turns', () => {
    const line = () => view().find((e) => e.props.onAccessibilityAction)!;
    expect(line().props.accessibilityActions).toEqual([{ name: 'before', label: 'Show 2026' }]);
    line().props.onAccessibilityAction({ nativeEvent: { actionName: 'before' } });
    expect(year()).toBe('2026');
    expect(line().props.accessibilityLabel).toBe('Year 2026');
    expect(line().props.accessibilityActions).toEqual([{ name: 'after', label: 'Show 2027' }]);
  });
});
