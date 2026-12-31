// Swiping a book left on the Books list: Edit opens the edit form, Delete asks first, and neither the
// tap that opens a book nor the hold that opens its menu is disturbed. The screen, the row, the
// confirmation and the library changes are the real ones, on a test database.
import { beforeEach, describe, expect, jest, test } from '@jest/globals';
import type { ReactElement, ReactNode } from 'react';
import { memoryDb } from './sqlite';

type El = ReactElement<Record<string, any>>;

// There is no renderer in this project: each component's hooks are kept by its place in the tree.
const mockR = { slots: new Map<string, any[]>(), at: '', n: 0, effects: [] as (() => void)[] };
const mockSlot = <T>(first: () => T): [any[], number] => {
  const list = mockR.slots.get(mockR.at) ?? [];
  mockR.slots.set(mockR.at, list);
  const i = mockR.n++;
  if (!(i in list)) list[i] = first();
  return [list, i];
};
jest.mock('react', () => ({
  ...(jest.requireActual('react') as object),
  useState: (first: any) => {
    const [list, i] = mockSlot(() => (typeof first === 'function' ? first() : first));
    return [list[i], (v: unknown) => { list[i] = v; }];
  },
  useRef: (first: unknown) => { const [list, i] = mockSlot(() => ({ current: first })); return list[i]; },
  useMemo: (make: () => unknown, deps: unknown[]) => {
    const [list, i] = mockSlot(() => ({ deps: null as unknown[] | null, value: undefined as unknown }));
    if (!list[i].deps || deps.some((d, k) => !Object.is(d, list[i].deps[k]))) list[i] = { deps, value: make() };
    return list[i].value;
  },
  useCallback: (f: unknown) => f,
  useContext: (context: { _currentValue: unknown }) => context._currentValue,
  useEffect: (effect: () => void | (() => void), deps: unknown[]) => {
    const [list, i] = mockSlot(() => ({ deps: null as unknown[] | null, undo: undefined as void | (() => void) }));
    const slot = list[i];
    if (slot.deps && deps.every((d, k) => Object.is(d, slot.deps[k]))) return;
    slot.deps = deps;
    mockR.effects.push(() => { slot.undo?.(); slot.undo = effect(); });
  },
}));

const mockState: { db: ReturnType<typeof memoryDb> | null; live: { bookId: string } | null } = { db: null, live: null };
const mockPush = jest.fn();
const mockAlert = jest.fn();
const mockMenuOpened = jest.fn();
let mockBlur: (() => void) | void;
jest.mock('@shopify/flash-list', () => ({ FlashList: 'FlashList' }));
jest.mock('expo-router', () => ({ useRouter: () => ({ push: mockPush }), useFocusEffect: (f: () => () => void) => { mockBlur = f(); } }));
jest.mock('react-native-gesture-handler/ReanimatedSwipeable', () => ({ __esModule: true, default: 'Swipeable', SwipeDirection: { LEFT: 'left', RIGHT: 'right' } }));
jest.mock('react-native-reanimated', () => ({ __esModule: true, default: { View: 'AnimatedView' }, ReduceMotion: {} }));
jest.mock('react-native-web/dist/exports/useWindowDimensions', () => ({ __esModule: true, default: () => ({ width: 390, height: 844 }) }));
jest.mock('react-native-web/dist/exports/Platform', () => ({ __esModule: true, default: { OS: 'ios', select: (o: any) => o.ios ?? o.default } }));
jest.mock('react-native-web/dist/exports/Alert', () => ({ __esModule: true, default: { alert: (...a: unknown[]) => mockAlert(...a) } }));
jest.mock('../components/Menu', () => ({
  HoldMenu: function HoldMenu({ children }: any) {
    return children({ onLongPress: mockMenuOpened, delayLongPress: 400, accessibilityActions: [], onAccessibilityAction: () => {} });
  },
}));
jest.mock('../components/BookRow', () => ({ BookRow: 'BookRow' }));
jest.mock('../components/Press', () => ({ Press: 'Press' }));
jest.mock('../components/Text', () => ({ Text: 'Text' }));
jest.mock('../components/Icon', () => ({ Icon: 'Icon' }));
jest.mock('../components/Cover', () => ({ Cover: 'Cover' }));
jest.mock('../components/controls', () => ({ Button: 'Button', IconButton: 'IconButton', SearchBox: 'SearchBox', Segments: 'Segments' }));
jest.mock('../components/OptionList', () => ({ MenuRow: 'MenuRow', OptionList: 'OptionList' }));
jest.mock('../components/entrance', () => ({ entrance: () => undefined }));
jest.mock('../components/layout', () => ({ COLUMN: 600, Empty: 'Empty', Meter: 'Meter', useSidePad: () => 20 }));
jest.mock('../components/Masthead', () => ({ PageTitle: 'PageTitle', TopBar: 'TopBar' }));
jest.mock('../components/ThumbBar', () => ({ ThumbBar: 'ThumbBar', useThumbRoom: () => 0 }));
jest.mock('../theme', () => ({ CHROME_SCALE: 1.4, TARGET: 44, radius: {}, space: { side: 20 }, useColors: () => ({}) }));
jest.mock('../lib/haptics', () => ({ haptic: { tap: () => {}, warn: () => {}, select: () => {} } }));
jest.mock('../lib/store', () => {
  const { readLibrary } = jest.requireActual<typeof import('../lib/db/read')>('../lib/db/read');
  const lib = () => readLibrary(mockState.db!);
  return { act: (change: (db: unknown) => unknown) => change(mockState.db), useLib: lib, useLive: () => mockState.live, useStore: { getState: () => ({ lib: lib() }) } };
});
/* eslint-disable import/first */
import { SeriesLink } from '../components/SeriesLink';
import { readLibrary } from '../lib/db/read';
import * as W from '../lib/db/write';
import Books from '../screens/Books';
/* eslint-enable import/first */

const db = () => mockState.db!;
const library = () => readLibrary(db());
const titles = () => library().books.map((b) => b.title).sort();

let seen: Set<string>;
function walk(node: ReactNode, path: string): El[] {
  if (Array.isArray(node)) return node.flatMap((x, i) => walk(x, `${path}/${(x as El | null)?.key ?? i}`));
  if (!node || typeof node !== 'object' || !('props' in node)) return [];
  const el = node as El;
  const p = el.props;
  if (typeof el.type === 'function') {
    mockR.at = `${path}:${el.type.name}`;
    seen.add(mockR.at);
    mockR.n = 0;
    return [el, ...walk((el.type as (x: unknown) => ReactNode)(p), mockR.at)];
  }
  if ((el.type as unknown) === 'FlashList') return [el, ...walk(p.ListHeaderComponent, `${path}/head`), ...p.data.flatMap((item: any, i: number) => walk(p.renderItem({ item }), `${path}/cell${cellOf(p.keyExtractor(item), i)}`))];
  if ((el.type as unknown) === 'Swipeable') {
    // Stands in for the gesture library's row: closing or resetting it is recorded.
    p.ref.current ??= { close: jest.fn(), reset: jest.fn() };
    p.ref.current.close.mockImplementation(() => p.onSwipeableWillClose('right'));
    return [el, ...walk(p.renderRightActions(), `${path}/actions`), ...walk(p.children, `${path}/kids`)];
  }
  return [el, ...walk(p.children, `${path}/v`)];
}
/** Which cell draws an item. By key, unless a test reuses cells by position as FlashList may. */
let cellOf: (key: string, i: number) => string;

/** The page as it stands now; what is no longer drawn is unmounted. */
function page(): El[] {
  seen = new Set();
  mockR.at = 'Books';
  mockR.n = 0;
  seen.add('Books');
  const all = walk(Books(), 'page');
  for (const [at, list] of mockR.slots) {
    if (seen.has(at)) continue;
    list.forEach((s) => s?.undo?.());
    mockR.slots.delete(at);
  }
  mockR.effects.splice(0).forEach((run) => run());
  return all;
}

const type = (e: El) => e.type as unknown;
const rowOf = (title: string) => {
  const all = page();
  const i = all.findIndex((e) => type(e) === 'Swipeable' && within(all, e).some((x) => type(x) === 'BookRow' && x.props.book.title === title));
  if (i < 0) throw new Error(`No row for ${title}`);
  const parts = within(all, all[i]);
  return { swipe: all[i].props, book: parts.find((e) => type(e) === 'BookRow')!.props, actions: parts.filter((e) => type(e) === 'Press').map((e) => e.props), tray: parts[1].props };
};
/** The elements from `e` up to the next row. */
const within = (all: El[], e: El) => {
  const from = all.indexOf(e);
  const next = all.findIndex((x, i) => i > from && type(x) === 'Swipeable');
  return all.slice(from, next < 0 ? undefined : next);
};
const swipeLeft = (title: string) => {
  rowOf(title).swipe.onSwipeableOpenStartDrag('left');
  rowOf(title).swipe.onSwipeableWillOpen('left');
};
const isOpen = (title: string) => !rowOf(title).tray['aria-hidden'];
const press = (title: string, name: 'Edit' | 'Delete') => rowOf(title).actions.find((a) => a.accessibilityLabel === `${name} ${title}`)!.onPress();
const alertButton = (style: string) => (mockAlert.mock.calls[0][2] as { text: string; style: string; onPress?: () => void }[]).find((b) => b.style === style)!;

beforeEach(() => {
  mockState.db = memoryDb();
  mockState.live = null;
  mockR.slots.clear();
  mockR.effects = [];
  cellOf = (key) => key;
  jest.clearAllMocks();
  W.addBook(db(), { id: 'dune', title: 'Dune', author: 'Frank Herbert', shelf: 'current', total_pages: 600 });
  W.addBook(db(), { id: 'emma', title: 'Emma', author: 'Jane Austen', shelf: 'current', total_pages: 400 });
});

describe('the actions', () => {
  test('a left swipe shows Edit and Delete, which are hidden from VoiceOver until then', () => {
    expect(rowOf('Dune').actions.map((a) => a.accessibilityLabel)).toEqual(['Edit Dune', 'Delete Dune']);
    expect(isOpen('Dune')).toBe(false);
    swipeLeft('Dune');
    expect(isOpen('Dune')).toBe(true);
    expect(isOpen('Emma')).toBe(false);
  });

  test('there is nothing on the other side, and no pull past the buttons', () => {
    const { swipe } = rowOf('Dune');
    expect(swipe.renderLeftActions).toBeUndefined();
    expect(swipe.overshootRight).toBe(false);
  });

  test('Edit opens the edit form for that book and closes the row', () => {
    swipeLeft('Emma');
    press('Emma', 'Edit');
    expect(mockPush.mock.calls).toEqual([['/edit-book/emma']]);
    expect(isOpen('Emma')).toBe(false);
    expect(mockAlert).not.toHaveBeenCalled();
  });

  test('a book the timer is running on offers Edit only', () => {
    mockState.live = { bookId: 'dune' };
    expect(rowOf('Dune').actions.map((a) => a.accessibilityLabel)).toEqual(['Edit Dune']);
    expect(rowOf('Emma').actions).toHaveLength(2);
  });
});

describe('Delete asks first', () => {
  test('swiping alone, however far, removes nothing and asks nothing', () => {
    swipeLeft('Dune');
    expect(mockAlert).not.toHaveBeenCalled();
    expect(titles()).toEqual(['Dune', 'Emma']);
  });

  test('the alert names the book and what goes with it, and the book is still there', () => {
    W.addNote(db(), { id: 'n1', book_id: 'dune', kind: 'quote', text: 'Fear is the mind-killer', page: null, at: '2026-12-01T12:00:00Z' });
    swipeLeft('Dune');
    press('Dune', 'Delete');
    expect(mockAlert).toHaveBeenCalledTimes(1);
    expect(mockAlert.mock.calls[0].slice(0, 2)).toEqual(['Remove from your bookshelf?', 'Dune leaves your library. Its 1 note goes too. This cannot be undone.']);
    expect(titles()).toEqual(['Dune', 'Emma']);
    expect(isOpen('Dune')).toBe(false);
  });

  test('Keep it keeps the book', () => {
    press('Dune', 'Delete');
    expect(alertButton('cancel').text).toBe('Keep it');
    alertButton('cancel').onPress?.();
    expect(titles()).toEqual(['Dune', 'Emma']);
  });

  test('Remove book removes that book and no other', () => {
    press('Dune', 'Delete');
    expect(alertButton('destructive').text).toBe('Remove book');
    alertButton('destructive').onPress!();
    expect(titles()).toEqual(['Emma']);
  });
});

describe('the tap and the hold', () => {
  test('a tap opens the book', () => {
    rowOf('Dune').book.onPress('dune');
    expect(mockPush.mock.calls).toEqual([['/book/dune']]);
  });

  test('with a row open, a tap on another book closes it, and the next tap opens the book', () => {
    swipeLeft('Dune');
    rowOf('Emma').book.onPress('emma');
    expect(mockPush).not.toHaveBeenCalled();
    expect(isOpen('Dune')).toBe(false);
    rowOf('Emma').book.onPress('emma');
    expect(mockPush.mock.calls).toEqual([['/book/emma']]);
  });

  test('letting go of a swipe is not a tap, opening or closing, and the next tap is', () => {
    jest.useFakeTimers();
    swipeLeft('Dune');
    rowOf('Dune').book.onPress('dune');
    expect(isOpen('Dune')).toBe(true);
    jest.runAllTimers();
    rowOf('Dune').swipe.onSwipeableCloseStartDrag('right');
    rowOf('Dune').swipe.onSwipeableWillClose('right');
    rowOf('Dune').book.onPress('dune');
    expect(mockPush).not.toHaveBeenCalled();
    jest.runAllTimers();
    rowOf('Dune').book.onPress('dune');
    expect(mockPush.mock.calls).toEqual([['/book/dune']]);
    jest.useRealTimers();
  });

  test('a tap on the open row closes it without opening the book', () => {
    jest.useFakeTimers();
    swipeLeft('Dune');
    jest.runAllTimers();
    rowOf('Dune').swipe.onSwipeableWillClose('right');
    rowOf('Dune').book.onPress('dune');
    expect(mockPush).not.toHaveBeenCalled();
    expect(isOpen('Dune')).toBe(false);
    jest.useRealTimers();
  });

  test('the series name in a row follows the same rules as the row', () => {
    jest.useFakeTimers();
    swipeLeft('Dune');
    expect(rowOf('Dune').book.beforeSeries()).toBe(false);
    expect(isOpen('Dune')).toBe(true);
    expect(rowOf('Emma').book.beforeSeries()).toBe(false);
    expect(isOpen('Dune')).toBe(false);
    expect(rowOf('Emma').book.beforeSeries()).toBe(true);
    const link = (before: () => boolean) => (SeriesLink({ inline: true, name: 'Dune', text: 'Dune #1', before }) as El).props.onPress();
    link(() => false);
    expect(mockPush).not.toHaveBeenCalled();
    link(() => true);
    expect(mockPush.mock.calls).toEqual([[{ pathname: '/series', params: { name: 'Dune' } }]]);
    jest.useRealTimers();
  });

  test('a hold opens the menu, closes an open row, and stops the finger dragging until it lifts', () => {
    swipeLeft('Emma');
    rowOf('Dune').book.hold.onLongPress();
    expect(mockMenuOpened).toHaveBeenCalledTimes(1);
    expect(isOpen('Emma')).toBe(false);
    expect(rowOf('Dune').swipe.enabled).toBe(false);
    rowOf('Dune').book.hold.onPressOut();
    expect(rowOf('Dune').swipe.enabled).toBe(true);
  });
});

describe('closing', () => {
  test('one row at a time: starting to swipe another closes the first', () => {
    swipeLeft('Dune');
    rowOf('Emma').swipe.onSwipeableOpenStartDrag('left');
    expect(isOpen('Dune')).toBe(false);
  });

  test.each([
    ['scrolling', () => page().find((e) => type(e) === 'FlashList')!.props.onScrollBeginDrag()],
    ['leaving the page', () => mockBlur!()],
  ])('%s closes the open row', (_, leave) => {
    swipeLeft('Dune');
    leave();
    expect(isOpen('Dune')).toBe(false);
  });

  test('a row reused for another book starts closed', () => {
    cellOf = (_, i) => String(i);
    const first = page().find((e) => type(e) === 'BookRow')!.props.book;
    swipeLeft(first.title);
    const handle = rowOf(first.title).swipe.ref.current;
    W.removeBook(db(), first.id);
    page();
    expect(handle.reset).toHaveBeenCalledTimes(1);
    expect(isOpen(titles()[0])).toBe(false);
  });

  test('a row that goes away while open does not swallow the next tap', () => {
    swipeLeft('Dune');
    W.removeBook(db(), 'dune');
    page();
    rowOf('Emma').book.onPress('emma');
    expect(mockPush.mock.calls).toEqual([['/book/emma']]);
  });
});

test('only the Books list has swipe actions', () => {
  const { readdirSync, readFileSync } = jest.requireActual<typeof import('node:fs')>('node:fs');
  const using = ['screens', 'components'].flatMap((d) => readdirSync(d, { recursive: true }).map((f) => `${d}/${f}`)).filter((f) => /\.tsx?$/.test(f)).filter((f) => /SwipeRow'|ReanimatedSwipeable'/.test(readFileSync(f, 'utf8')));
  expect(using.sort()).toEqual(['components/SwipeRow.tsx', 'screens/Books.tsx']);
});
