// Change on Start reading: the covers open in a sheet over the form, the form itself never moves,
// choosing changes the book, and closing keeps it.
import { beforeEach, describe, expect, jest, test } from '@jest/globals';
import type { ReactElement, ReactNode } from 'react';
import { pickerColumns, startChoices } from '../lib/start';
import type { Book } from '../lib/types';

type El = ReactElement<Record<string, any>>;

// There is no renderer in this project, so state is kept here from one draw to the next.
const mockHooks = { at: 0, slots: [] as any[] };
jest.mock('react', () => ({
  ...(jest.requireActual('react') as object),
  useEffect: () => {},
  useState: (initial: unknown) => {
    const i = mockHooks.at++;
    if (!(i in mockHooks.slots)) mockHooks.slots[i] = typeof initial === 'function' ? initial() : initial;
    return [mockHooks.slots[i], (v: unknown) => (mockHooks.slots[i] = v)];
  },
}));

const book = (id: string, title: string, extra: object = {}) => ({ id, title, author: 'An Author', cover: '', total_pages: 300, current_page: 0, shelf: 'want', ...extra });
let mockBooks: ReturnType<typeof book>[] = [];
let mockParams: { book?: string } = {};
const mockError = { now: '' };
const mockStart = jest.fn();
const mockRouter = { back: jest.fn(), canGoBack: () => true, dismissTo: jest.fn(), navigate: jest.fn(), push: jest.fn(), replace: jest.fn() };

jest.mock('expo-router', () => ({
  DarkTheme: {}, DefaultTheme: {}, ThemeProvider: () => null,
  Stack: Object.assign(() => null, { Screen: () => null }),
  useRouter: () => mockRouter,
  useLocalSearchParams: () => mockParams,
}));
jest.mock('expo-splash-screen', () => ({ preventAutoHideAsync: async () => {}, hideAsync: async () => {} }));
jest.mock('expo-status-bar', () => ({ StatusBar: () => null }));
jest.mock('react-native-gesture-handler', () => ({ GestureHandlerRootView: () => null }));
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 34, left: 0, right: 0 }) }));
jest.mock('react-native-web/dist/exports/Keyboard', () => ({ __esModule: true, default: { dismiss: () => {} } }));
jest.mock('react-native-web/dist/exports/useWindowDimensions', () => ({ __esModule: true, default: () => ({ width: 390, height: 844 }) }));
jest.mock('../components/controls', () => ({ Button: () => null, Field: () => null, IconButton: () => null, Segments: () => null }));
jest.mock('../components/forms', () => ({ PageField: () => null, pageValue: (p: number) => ({ text: String(p), unit: 'page' }), readPage: (v: { text: string }) => Number(v.text) }));
jest.mock('../components/Countdown', () => ({ Countdown: () => null }));
jest.mock('../components/Cover', () => ({ Cover: () => null }));
jest.mock('../components/CoverChoice', () => ({ CoverChoice: () => null }));
jest.mock('../components/Icon', () => ({ Icon: () => null }));
jest.mock('../components/layout', () => ({ Empty: () => null, Figures: () => null, Meter: () => null, Section: () => null, Sheet: () => null }));
jest.mock('../components/Press', () => ({ Press: () => null }));
jest.mock('../components/Text', () => ({ Text: () => null }));
jest.mock('../hooks', () => ({
  useClose: () => () => mockRouter.back(),
  useAttempt: () => ({ error: mockError.now, attempt: (f: () => void) => { try { f(); } catch (e) { mockError.now = (e as Error).message; } } }),
}));
jest.mock('../lib/actions', () => ({ startTimer: (...a: unknown[]) => mockStart(...a) }));
jest.mock('../lib/haptics', () => ({ haptic: { select: () => {} } }));
jest.mock('../lib/library', () => ({ enrich: async () => {}, warmShelves: () => {} }));
jest.mock('../lib/sync/live', () => ({ startCloudSync: () => {} }));
jest.mock('../lib/store', () => ({
  boot: () => {}, setLive: () => {},
  useLib: () => ({ books: mockBooks, sessions: [], notes: [], hidden: [], settings: { lap_pages: 10 } }),
  useLive: () => null,
  useStore: (pick: (s: object) => unknown) => pick({ ready: true, failed: '', lib: { settings: { theme: 'night' } } }),
}));
jest.mock('../theme', () => ({ palettes: { night: {} }, radius: {}, space: {}, useColors: () => ({}), useFaces: () => ({}), useLight: () => false }));
/* eslint-disable import/first */
import RootLayout from '../screens/RootLayout';
import Start from '../screens/Start';
import StartBook from '../screens/StartBook';
/* eslint-enable import/first */

function elements(node: ReactNode): El[] {
  if (Array.isArray(node)) return node.flatMap(elements);
  if (!node || typeof node !== 'object' || !('props' in node)) return [];
  const el = node as El;
  return [el, ...elements(el.props.children), ...elements(el.props.footer)];
}
const draw = (el: El) => elements((el.type as (p: object) => ReactNode)(el.props));
const labelled = (els: El[], label: string) => els.find((e) => e.props.accessibilityLabel === label || e.props.label === label)!;

/** The Start form as drawn now, with the book card opened up too. */
function form() {
  mockHooks.at = 0;
  const els = draw(Start() as El);
  const card = els.find((e) => e.props.book && 'onChange' in e.props)!;
  return { els, card, shown: draw(card) };
}
const tapChange = () => form().shown.find((e) => /Read a different book$/.test(e.props.accessibilityLabel ?? ''))!.props.onPress();
const typed = (label: string) => labelled(form().els, label).props.value;
/** The form without its handlers, to compare one draw with the next. */
const looks = () => JSON.stringify(form().els.map((e) => [(e.type as { name?: string }).name ?? e.type, e.key, Object.fromEntries(Object.entries(e.props).filter(([k]) => k !== 'children' && k !== 'footer'))]));

/** The sheet, opened the way Change last opened it. */
function picker() {
  const to = mockRouter.navigate.mock.lastCall![0] as { pathname: string; params: { book: string } };
  expect(to.pathname).toBe('/start-book');
  const formParams = mockParams;
  mockParams = to.params;
  const els = elements(StartBook());
  mockParams = formParams;
  // The list has to be the whole sheet: iOS draws one placed under a separate header over that header.
  expect(els[0].props.renderItem).toBeDefined();
  const list = els[0].props;
  expect(list.stickyHeaderIndices).toEqual([0]);
  const covers = list.data.map((item: unknown) => elements(list.renderItem({ item })).find((e) => e.props.onPress)!) as El[];
  return { els: elements(list.ListHeaderComponent), list, labels: covers.map((e) => e.props.accessibilityLabel), tap: (title: string) => covers.find((e) => e.props.accessibilityLabel.startsWith(title))!.props.onPress() };
}
/** What the router does with dismissTo: the form underneath gets the params it was sent. */
function choose(title: string) {
  picker().tap(title);
  const to = mockRouter.dismissTo.mock.lastCall![0] as { pathname: string; params: { book: string } };
  expect(to.pathname).toBe('/start');
  mockParams = to.params;
}

beforeEach(() => {
  mockHooks.slots = [];
  mockParams = {};
  mockError.now = '';
  mockBooks = [book('a', 'Red Rising', { shelf: 'current', total_pages: 380, current_page: 286 }), book('b', 'Golden Son', { total_pages: 464, current_page: 12 }), book('c', 'Finished', { shelf: 'read' })];
  jest.clearAllMocks();
});

describe('opening the picker', () => {
  test('goes over the form, which stays exactly as it was', () => {
    const before = looks();
    tapChange();
    expect(mockRouter.navigate).toHaveBeenCalledWith({ pathname: '/start-book', params: { book: 'a' } });
    expect(looks()).toBe(before);
    expect(form().card.props.book.id).toBe('a');
  });

  test('is a sheet that covers part of the screen, with a grabber and the form dimmed behind it', () => {
    mockHooks.at = 0;
    const screens = elements(RootLayout()).filter((e) => e.props.name === 'start-book');
    expect(screens).toHaveLength(1);
    const { options } = screens[0].props;
    expect(options).toMatchObject({ presentation: 'formSheet', sheetGrabberVisible: true, headerShown: false });
    expect(options.sheetAllowedDetents[0]).toBeLessThan(1);
    // Left alone, the page behind is dimmed at every height and the sheet can be swiped away.
    expect(options.sheetLargestUndimmedDetentIndex).toBeUndefined();
    expect(options.gestureEnabled).toBeUndefined();
  });

  test('shows the unfinished books, the current one first and marked', () => {
    tapChange();
    const p = picker();
    expect(p.labels).toEqual(['Red Rising by An Author, current choice', 'Golden Son by An Author']);
    expect(p.list.numColumns).toBe(3);
  });

  test('the books you are reading come before the ones you only want to read', () => {
    expect(startChoices([{ id: 'w', shelf: 'want' }, { id: 'c', shelf: 'current' }, { id: 'x', shelf: 'want' }] as Book[], 'x').map((b) => b.id)).toEqual(['x', 'c', 'w']);
  });

  test('is only offered when there is another book', () => {
    mockBooks = mockBooks.filter((b) => b.id !== 'b');
    expect(form().card.props.onChange).toBeUndefined();
  });
});

describe('choosing a book', () => {
  test('returns to the form for that book, at its own bookmark and page count', () => {
    tapChange();
    choose('Golden Son');
    expect(form().card.props.book.id).toBe('b');
    expect(typed('Starting from')).toEqual({ text: '12', unit: 'page' });
    expect(typed('Pages in your copy')).toBe('464');
    expect(typed('Pages per lap')).toBe(10);
    form().els.find((e) => e.props.title === 'Start the clock')!.props.onPress();
    form().els.find((e) => e.props.onDone)!.props.onDone(); // the countdown running out
    expect(mockStart).toHaveBeenCalledWith('b', 12, 10, 464, { unit: 'page', percent: 3 });
  });

  test('keeps what was typed for each book, there and back', () => {
    labelled(form().els, 'Starting from').props.onChange({ text: '290', unit: 'page' });
    labelled(form().els, 'Pages per lap').props.onChange(20);
    tapChange();
    choose('Golden Son');
    expect(typed('Starting from').text).toBe('12');
    expect(typed('Pages per lap')).toBe(10);
    labelled(form().els, 'Pages in your copy').props.onChangeText('470');
    tapChange();
    choose('Red Rising');
    expect(typed('Starting from').text).toBe('290');
    expect(typed('Pages per lap')).toBe(20);
    tapChange();
    choose('Golden Son');
    expect(typed('Pages in your copy')).toBe('470');
  });

  test('an error about one book does not follow you to another', () => {
    labelled(form().els, 'Starting from').props.onChange({ text: '380', unit: 'page' });
    form().els.find((e) => e.props.title === 'Start the clock')!.props.onPress();
    const alert = () => form().els.find((e) => e.props.accessibilityLiveRegion && e.props.color === 'bad');
    expect(alert()!.props.children).toBe("That's the last page. Start from an earlier one.");
    tapChange();
    choose('Golden Son');
    expect(alert()).toBeUndefined();
  });
});

describe('dismissing', () => {
  test.each(['Close', 'the current book'])('%s goes back with the same book and what was typed', (how) => {
    labelled(form().els, 'Starting from').props.onChange({ text: '290', unit: 'page' });
    const before = looks();
    tapChange();
    const p = picker();
    if (how === 'Close') labelled(p.els, 'Close').props.onPress();
    else p.tap('Red Rising');
    expect(mockRouter.back).toHaveBeenCalledTimes(1);
    expect(mockRouter.dismissTo).not.toHaveBeenCalled();
    expect(looks()).toBe(before);
  });
});

test('covers per row: 2 on the narrowest phone, 3 on others, and an iPad sheet is not the whole screen', () => {
  expect([320, 375, 390, 440, 1024].map((w) => pickerColumns(w, 100))).toEqual([2, 3, 3, 3, 4]);
});
