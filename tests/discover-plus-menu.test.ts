// The plus beside each cover on Discover: opens Want, Star and Read, and each one does what it says.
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
import { applyRecord, readRecord } from '../lib/sync/records';
import { draw, forget } from './helpers/draw';
/* eslint-enable import/first */

const card: Card = toCard({ key: '/works/OL50W', title: 'Morning Star', author_name: ['Pierce Brown'], cover_i: 501, number_of_pages_median: 525, language: ['eng'] })!;
const OPTIONS = ['Want', 'Star', 'Read'];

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
  globalThis.fetch = (async () => new Response('', { status: 404 })) as typeof fetch;
});

describe('opening and closing', () => {
  test('one plus replaces the two buttons, and it is bigger than they were', () => {
    expect(labels().slice(1)).toEqual(['Add Morning Star']);
    const circle = draw(presses()[1].props.children)[0];
    expect(circle.props.style.width).toBeGreaterThan(44);
    expect(menu()).toEqual([]);
  });

  test('a tap opens Want, Star and Read, none applied yet', () => {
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
  test('Want adds it to Want to Read, with one light tap', async () => {
    openMenu();
    await choose('Want');
    expect(books()).toMatchObject([{ title: 'Morning Star', shelf: 'want', finished: '' }]);
    expect(books()[0].meta?.starred).toBeUndefined();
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

  test('Star puts it on Want to Read with a star, shown by the title', async () => {
    const stars = () => row().filter((e) => e.type === 'Icon' && e.props.name === 'star').length;
    expect(stars()).toBe(0);
    openMenu();
    await choose('Star');
    expect(books()).toMatchObject([{ shelf: 'want', meta: { starred: true } }]);
    expect(stars()).toBe(1);
    expect(labels()[0]).toContain('Starred');
  });
});

describe('a book you have', () => {
  test.each([['want', 'Want'], ['read', 'Read'], ['current', 'Reading']] as const)('on %s: that line is checked, and tapping it opens the book', async (shelf, label) => {
    own(shelf);
    openMenu();
    expect(menu().filter((m) => m.on).map((m) => m.label)).toEqual([label]);
    expect(menu().map((m) => m.label).filter((l) => l !== 'Reading')).toEqual(OPTIONS);
    const before = books();
    await choose(label);
    expect(mockRouter.dismissAll).toHaveBeenCalled();
    expect(mockRouter.push).toHaveBeenCalledWith('/book/mine');
    expect(books()).toEqual(before);
  });

  test('another shelf moves it there, and Read is finished today', async () => {
    own('current');
    openMenu();
    await choose('Read');
    expect(books()).toMatchObject([{ id: 'mine', shelf: 'read', finished: dayOf() }]);
    openMenu();
    await choose('Want');
    expect(books()).toMatchObject([{ id: 'mine', shelf: 'want', finished: '' }]);
    expect(mockRouter.push).not.toHaveBeenCalled();
    expect(mockHaptic.tap).toHaveBeenCalledTimes(2);
  });

  test('Star goes on and comes off the same way, leaving the shelf alone', async () => {
    own('read', { finished: '2026-11-02' });
    const before = books();
    openMenu();
    await choose('Star');
    expect(books()).toMatchObject([{ shelf: 'read', finished: '2026-11-02', meta: { starred: true } }]);
    openMenu();
    expect(menu().filter((m) => m.on).map((m) => m.label)).toEqual(['Star', 'Read']);
    await choose('Star');
    expect(books()).toEqual(before);
  });
});

describe('the star is kept', () => {
  const starred = () => {
    own('want');
    W.starBook(db(), 'mine', true);
  };

  test('through a new edition, even one filed under another work, and a catalogue lookup', () => {
    starred();
    W.setEdition(db(), 'mine', { meta: { work: 'OL99W' }, total_pages: 544 });
    expect(books()[0].meta).toMatchObject({ work: 'OL99W', starred: true });
    W.enrichBook(db(), 'mine', { meta: { year: 2016 } });
    expect(books()[0].meta?.starred).toBe(true);
  });

  test('a lookup never adds one', () => {
    own('want');
    W.enrichBook(db(), 'mine', { meta: { starred: true } });
    W.setEdition(db(), 'mine', { meta: { work: 'OL50W', starred: true } });
    expect(books()[0].meta?.starred).toBeUndefined();
  });

  test('in a backup and over iCloud', () => {
    starred();
    const file = JSON.parse(JSON.stringify(exportLibrary(readLibrary(db()))));
    const record = readRecord(db(), 'book', 'mine', 1, 'phone');
    for (const bring of [(to: ReturnType<typeof memoryDb>) => importLibrary(to, file), (to: ReturnType<typeof memoryDb>) => applyRecord(to, record)]) {
      const other = memoryDb();
      bring(other);
      expect(readLibrary(other).books[0].meta?.starred).toBe(true);
    }
  });
});
