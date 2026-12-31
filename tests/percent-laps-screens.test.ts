// The switch between page laps and percent laps on the Start and Timer screens: which sizes it
// shows, and what it says when the book has no page count.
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
}));

let mockSettings: Record<string, unknown> = {};
let mockTotal = 0;
const mockChangePercent = jest.fn();
const mockStart = jest.fn();
const mockBook = () => ({ id: 'b1', title: 'Middlemarch', author: 'George Eliot', total_pages: mockTotal, current_page: 0, shelf: 'current' });
const mockReplace = jest.fn();
jest.mock('expo-router', () => ({ useRouter: () => ({ replace: mockReplace }), useLocalSearchParams: () => ({}) }));
jest.mock('../components/controls', () => ({ Button: () => null, Field: () => null, IconButton: () => null, Segments: () => null }));
jest.mock('../components/forms', () => ({ PageField: () => null, pageValue: (p: number) => ({ text: String(p), unit: 'page' }), readPage: (v: { text: string }) => Number(v.text) }));
jest.mock('react-native-web/dist/exports/Keyboard', () => ({ __esModule: true, default: { dismiss: () => {} } }));
jest.mock('../components/Countdown', () => ({ Countdown: () => null }));
jest.mock('../components/Cover', () => ({ Cover: () => null }));
jest.mock('../components/CoverChoice', () => ({ CoverChoice: () => null }));
jest.mock('../components/Icon', () => ({ Icon: () => null }));
jest.mock('../components/layout', () => ({ Empty: () => null, Figures: () => null, Meter: () => null, Section: () => null, Sheet: () => null }));
jest.mock('../components/Press', () => ({ Press: () => null }));
jest.mock('../components/Text', () => ({ Text: () => null }));
jest.mock('../hooks', () => ({ useAttempt: () => ({ error: '', attempt: (f: () => void) => f() }) }));
jest.mock('../lib/actions', () => ({ changeLapPercent: (n: unknown) => mockChangePercent(n), changeLapSize: () => {}, startTimer: (...a: unknown[]) => mockStart(...a) }));
jest.mock('../lib/store', () => ({
  useLib: () => ({ books: [mockBook()], sessions: [], notes: [], hidden: [], settings: mockSettings }),
  useLive: () => null,
  useStore: Object.assign((pick: (s: object) => unknown) => pick({ lib: { settings: mockSettings } }), { setState: jest.fn() }),
}));
jest.mock('../theme', () => ({ radius: {}, space: {}, useColors: () => ({}) }));
/* eslint-disable import/first */
import { LapSize } from '../components/LapSize';
import Start from '../screens/Start';
/* eslint-enable import/first */

function elements(node: ReactNode): El[] {
  if (Array.isArray(node)) return node.flatMap(elements);
  if (!node || typeof node !== 'object' || !('props' in node)) return [];
  const el = node as El;
  return [el, ...elements(el.props.children), ...elements(el.props.footer)];
}
const words = (els: El[]) => els.flatMap((e) => e.props.children).filter((c) => typeof c === 'string').join(' ');
const segments = (els: El[], label: string): any => els.find((e) => e.props.label === label && e.props.options)?.props;
const shown = (els: El[], label: string) => segments(els, label)?.options.map((o: [unknown, string]) => o[1]);

/** Start draws a form for the book; its state is the form's own. */
function start() {
  mockHooks.at = 0;
  const form = Start() as El;
  return elements((form.type as (p: object) => ReactNode)(form.props));
}
function timer(over: Partial<T.Live> = {}) {
  mockHooks.at = 0;
  return elements(LapSize({ live: { ...T.startLive({ sessionId: 's1', bookId: 'b1', startPage: 0, lapPages: 10, par: 60 }, 1), ...over }, total: mockTotal }));
}

beforeEach(() => {
  mockHooks.slots = [];
  mockSettings = { lap_pages: 10 };
  mockTotal = 380;
  mockChangePercent.mockClear();
  mockStart.mockClear();
  mockReplace.mockClear();
});

describe('Start', () => {
  test('opens on pages, as before; switching to percent offers 1, 3 and 5%, and starts that way', () => {
    let s = start();
    expect(shown(s, 'Measure laps in')).toEqual(['Pages per lap', 'Percent per lap']);
    expect(shown(s, 'Pages per lap')).toEqual(['5 pages', '10 pages', '20 pages']);
    segments(s, 'Measure laps in').onChange('percent');
    s = start();
    expect(shown(s, 'Pages per lap')).toBeUndefined();
    expect(shown(s, 'Percent per lap')).toEqual(['1%', '3%', '5%']);
    expect(words(s)).toContain('3% of 380 pages is 11 pages a lap.');
    segments(s, 'Percent per lap').onChange(5);
    s = start();
    expect(words(s)).toContain('5% of 380 pages is 19 pages a lap.');
    s.find((e) => e.props.title === 'Start the clock')!.props.onPress();
    expect(mockStart).not.toHaveBeenCalled();
    expect(mockReplace).toHaveBeenCalledWith('/timer');
  });

  test('opens on percent when that was the last choice', () => {
    mockSettings = { lap_pages: 10, lap_unit: 'percent', lap_percent: 1 };
    const s = start();
    expect(segments(s, 'Measure laps in').value).toBe('percent');
    expect(segments(s, 'Percent per lap').value).toBe(1);
  });

  test('a book with no page count says so and shows page sizes, until a count is typed', () => {
    mockTotal = 0;
    mockSettings = { lap_pages: 10, lap_unit: 'percent' };
    let s = start();
    expect(words(s)).toContain('Percent laps need the number of pages in your copy.');
    expect(words(s)).toContain('or this session will lap in pages.');
    expect(shown(s, 'Pages per lap')).toEqual(['5 pages', '10 pages', '20 pages']);
    s.find((e) => e.props.keyboardType === 'number-pad')!.props.onChangeText('300');
    s = start();
    expect(words(s)).not.toContain('Percent laps need');
    expect(shown(s, 'Percent per lap')).toEqual(['1%', '3%', '5%']);
  });
});

describe('Timer', () => {
  test('page laps show page sizes, percent laps show percents', () => {
    expect(shown(timer(), 'Pages per lap')).toEqual(['5 pages', '10 pages', '20 pages']);
    const p = timer({ lapPercent: 5 });
    expect(shown(p, 'Percent per lap')).toEqual(['1%', '3%', '5%']);
    expect(segments(p, 'Percent per lap').value).toBe(5);
    expect(shown(p, 'Pages per lap')).toBeUndefined();
  });

  test('the switch goes to the last percent used, and back to pages', () => {
    mockSettings = { lap_percent: 1 };
    segments(timer(), 'Measure laps in').onChange('percent');
    expect(mockChangePercent).toHaveBeenLastCalledWith(1);
    segments(timer({ lapPercent: 1 }), 'Measure laps in').onChange('page');
    expect(mockChangePercent).toHaveBeenLastCalledWith(null);
  });

  test('no page count: it stays on pages and says why', () => {
    mockTotal = 0;
    expect(words(timer())).not.toContain('Percent laps need');
    segments(timer(), 'Measure laps in').onChange('percent');
    const s = timer();
    expect(mockChangePercent).not.toHaveBeenCalled();
    expect(segments(s, 'Measure laps in').value).toBe('page');
    expect(words(s)).toContain('Percent laps need a page count. Laps stay in pages.');
  });
});
