// The plus beside each cover on Discover: opens Reading, Want to Read and Read, and each one does what it says.
// The menu, the row and the library changes are the real ones, on a test database.
import { beforeEach, describe, expect, jest, test } from '@jest/globals';
import { createElement } from 'react';
import type { Card } from '../lib/catalog';
import { memoryDb } from './sqlite';

const mockState: { db: ReturnType<typeof memoryDb> | null } = { db: null };
const mockHaptic = { tap: jest.fn(), select: jest.fn() };
const mockRouter = { push: jest.fn(), dismissAll: jest.fn() };

jest.mock('react', () => ({ ...(jest.requireActual('react') as object), ...(jest.requireActual('./helpers/draw') as { hooks: object }).hooks }));
jest.mock('react-native-reanimated', () => ({ __esModule: true, default: { View: 'AnimatedView' }, FadeIn: { duration: () => ({ reduceMotion: () => undefined }) }, ReduceMotion: {} }));
jest.mock('react-native-web/dist/exports/useWindowDimensions', () => ({ __esModule: true, default: () => ({ width: 390, height: 844 }) }));
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }));
jest.mock('expo-router', () => ({ useRouter: () => mockRouter }));
jest.mock('../components/Press', () => ({ Press: 'Press' }));
jest.mock('../components/Text', () => ({ Text: 'Text' }));
jest.mock('../components/Icon', () => ({ Icon: 'Icon' }));
jest.mock('../components/Cover', () => ({ Cover: 'Cover', StillCovers: { Provider: 'Still' } }));
jest.mock('../components/controls', () => ({ Button: 'Button' }));
jest.mock('../components/Ratings', () => ({ ratingLine: () => '' }));
jest.mock('../theme', () => ({ CHROME_SCALE: 1.4, TARGET: 44, radius: {}, space: {}, useColors: () => ({}) }));
jest.mock('../lib/haptics', () => ({ haptic: { tap: () => mockHaptic.tap(), select: () => mockHaptic.select() } }));
jest.mock('../lib/covers', () => ({ keepCover: async () => {} }));
jest.mock('../lib/store', () => {
  const { readLibrary } = jest.requireActual<typeof import('../lib/db/read')>('../lib/db/read');
  const lib = () => readLibrary(mockState.db!);
  return { database: () => mockState.db, act: (change: (db: unknown) => unknown) => change(mockState.db), useLib: lib, useStore: { getState: () => ({ lib: lib() }) } };
});
/* eslint-disable import/first */
import { FoundRow } from '../components/FoundRow';
import { toCard } from '../lib/catalog';
import { dayOf } from '../lib/dates';
import { exportLibrary, importLibrary } from '../lib/db/import';
import { readLibrary } from '../lib/db/read';
import * as W from '../lib/db/write';
import { catalog } from '../lib/library';
import { applyRecord, readRecord } from '../lib/sync/records';
import { draw, forget } from './helpers/draw';
/* eslint-enable import/first */

const card: Card = toCard({ key: '/works/OL50W', title: 'Morning Star', author_name: ['Pierce Brown'], cover_i: 501, number_of_pages_median: 525, language: ['eng'] })!;
const OPTIONS = ['Reading', 'Want to Read', 'Read'];

const db = () => mockState.db!;
const books = () => readLibrary(db()).books;
const measured = { measureInWindow: (f: (...box: number[]) => void) => f(314, 300, 56, 56) };
/** The row as it stands now. */
const row = () => draw(createElement(FoundRow, { card }), (ref) => { ref.current = measured; });
const presses = () => row().filter((e) => e.type === 'Press');
const labels = () => presses().map((e) => e.props.accessibilityLabel as string);
const words = (el: ReturnType<typeof row>[number]) => draw(el.props.children).filter((e) => e.type === 'Text').map((e) => e.props.children).join(' ');
const press = (label: string) => {
  const hit = presses().filter((e) => e.props.accessibilityLabel === label).pop();
  if (!hit) throw new Error(`No "${label}" in ${JSON.stringify(labels())}`);
  return hit.props.onPress();
};
/** The menu's lines, in order: its words, and whether each has a checkmark. Empty when closed. */
const menu = () => presses().filter((e) => 'selected' in (e.props.accessibilityState ?? {})).map((e) => ({ label: words(e), on: e.props.accessibilityState.selected as boolean, says: e.props.accessibilityLabel as string }));
const openMenu = () => press(labels().find((l) => l === 'Add Morning Star' || l.endsWith('. Change'))!);
const choose = async (label: string) => {
  press(menu().find((m) => m.label === label)!.says);
  // Adding asks the catalogue for details first.
  while (presses().some((e) => e.props.disabled)) await new Promise((r) => setTimeout(r, 5));
};
const own = (shelf: 'want' | 'current' | 'read', over: object = {}) => W.addBook(db(), { id: 'mine', title: 'Morning Star', author: 'Pierce Brown', shelf, total_pages: 525, meta: { work: 'OL50W' }, ...over });

beforeEach(() => {
  mockState.db = memoryDb();
  forget();
  jest.clearAllMocks();
  // The catalogue keeps the fetch it was loaded with, so replacing the global one would still ask the real Open Library.
  jest.spyOn(catalog, 'detail').mockResolvedValue(null);
});

describe('opening and closing', () => {
  test('one plus replaces the two buttons, and it is bigger than they were', () => {
    expect(labels().slice(1)).toEqual(['Add Morning Star']);
    const circle = draw(presses()[1].props.children)[0];
    expect(circle.props.style.width).toBeGreaterThan(44);
    expect(menu()).toEqual([]);
  });

  test('a tap opens Reading, Want to Read and Read, none applied yet', () => {
    openMenu();
    expect(menu().map((m) => m.label)).toEqual(OPTIONS);
    expect(menu().some((m) => m.on)).toBe(false);
    expect(books()).toEqual([]);
  });

  test('a second tap on the plus closes it without choosing', () => {
    openMenu();
    press('Close the menu');
    expect(menu()).toEqual([]);
    expect(labels().slice(1)).toEqual(['Add Morning Star']);
    expect(books()).toEqual([]);
  });

  test('a tap outside closes it without choosing', () => {
    openMenu();
    const outside = row().find((e) => e.type !== 'Press' && e.props.accessibilityLabel === 'Close the menu')!;
    outside.props.onPress();
    expect(menu()).toEqual([]);
    expect(books()).toEqual([]);
  });
});

describe('a book you do not have', () => {
  test('Want to Read adds it to Want to Read, with one light tap', async () => {
    openMenu();
    await choose('Want to Read');
    expect(books()).toMatchObject([{ title: 'Morning Star', shelf: 'want', finished: '' }]);
    expect(menu()).toEqual([]);
    expect(mockHaptic.tap).toHaveBeenCalledTimes(1);
  });

  test('Read adds it to Read, finished today, and the date can still be changed', async () => {
    openMenu();
    await choose('Read');
    expect(books()).toMatchObject([{ shelf: 'read', finished: dayOf(), current_page: 525 }]);
    W.updateBook(db(), books()[0].id, { finished: '2026-12-01' });
    expect(books()[0].finished).toBe('2026-12-01');
  });

  test('Reading adds it to Reading', async () => {
    openMenu();
    await choose('Reading');
    expect(books()).toMatchObject([{ shelf: 'current', finished: '' }]);
  });
});

describe('a book you have', () => {
  test.each([['want', 'Want to Read'], ['read', 'Read'], ['current', 'Reading']] as const)('on %s: that line is checked, and tapping it opens the book', async (shelf, label) => {
    own(shelf);
    openMenu();
    expect(menu().filter((m) => m.on).map((m) => m.label)).toEqual([label]);
    expect(menu().map((m) => m.label)).toEqual(OPTIONS);
    const before = books();
    await choose(label);
    // Nothing is closed on the way, so back returns to the list the row is in.
    expect(mockRouter.dismissAll).not.toHaveBeenCalled();
    expect(mockRouter.push).toHaveBeenCalledWith('/book/mine');
    expect(books()).toEqual(before);
  });

  test('in the Add a book sheet, the sheet closes before the book opens', () => {
    own('want');
    const order: string[] = [];
    mockRouter.dismissAll.mockImplementationOnce(() => { order.push('close'); });
    mockRouter.push.mockImplementationOnce(() => { order.push('open'); });
    const drawn = () => draw(createElement(FoundRow, { card, leave: true }), (ref) => { ref.current = measured; }).filter((e) => e.type === 'Press');
    drawn().find((e) => String(e.props.accessibilityLabel).endsWith('Change'))!.props.onPress();
    drawn().find((e) => e.props.accessibilityState?.selected)!.props.onPress();
    expect(order).toEqual(['close', 'open']);
  });

  test('another shelf moves it there, and Read is finished today', async () => {
    own('current');
    openMenu();
    await choose('Read');
    expect(books()).toMatchObject([{ id: 'mine', shelf: 'read', finished: dayOf() }]);
    openMenu();
    await choose('Want to Read');
    expect(books()).toMatchObject([{ id: 'mine', shelf: 'want', finished: '' }]);
    expect(mockRouter.push).not.toHaveBeenCalled();
    expect(mockHaptic.tap).toHaveBeenCalledTimes(2);
  });
});
