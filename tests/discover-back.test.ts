// Going forward and back from a book in Discover. The sheet keeps a stack: the author, a subject, the series,
// another book and your own copy each open on top of the book, and back returns to it as it was left.
// The screens and the links are the real ones; the stack here is a list, and a push has to name a real route.
import { beforeEach, describe, expect, jest, test } from '@jest/globals';
import fs from 'node:fs';
import path from 'node:path';
import { createElement, type ComponentType } from 'react';
import type { Card } from '../lib/catalog';
import { memoryDb } from './sqlite';

type To = string | { pathname: string; params: Record<string, string> };
type Page = { key: string; file: string; params: Record<string, string> };
const mockNav: { stack: Page[]; made: number } = { stack: [], made: 0 };
const mockState: { db: ReturnType<typeof memoryDb> | null } = { db: null };
const mockTop = () => mockNav.stack[mockNav.stack.length - 1];
const mockRouter = {
  push: (to: To) => mockNav.stack.push({ key: `page${++mockNav.made}`, ...mockRoute(to) }),
  back: () => mockNav.stack.pop(),
  canGoBack: () => true,
  // Closing the sheet from a link is what used to lose the book.
  dismissAll: () => { throw new Error('a link closed the book'); },
};
/** The file in app/ that a link opens: a fixed name first, then a [param]. */
function mockRoute(to: To): Omit<Page, 'key'> {
  const [href, params] = typeof to === 'string' ? [to, {}] : [to.pathname, to.params];
  const at = `app${href}.tsx`;
  if (fs.existsSync(path.join(__dirname, '..', at))) return { file: at, params };
  const cut = href.lastIndexOf('/');
  const dir = `app${href.slice(0, cut)}`;
  const file = fs.readdirSync(path.join(__dirname, '..', dir)).find((f) => f.startsWith('['));
  if (!file) throw new Error(`No route for ${href}`);
  return { file: `${dir}/${file}`, params: { ...params, [file.slice(1, file.indexOf(']'))]: href.slice(cut + 1) } };
}

jest.mock('react', () => ({ ...(jest.requireActual('react') as object), ...(jest.requireActual('./helpers/draw') as { hooks: object }).hooks, useCallback: (f: unknown) => f }));
jest.mock('react-native', () => ({ Platform: { OS: 'ios' }, ScrollView: 'ScrollView', View: 'View', StyleSheet: { hairlineWidth: 1, create: (s: object) => s } }));
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0 }) }));
jest.mock('@shopify/flash-list', () => ({ FlashList: function FlashList(p: { ListHeaderComponent: unknown; data: { work: string }[]; renderItem: (x: { item: unknown }) => unknown }) { return [p.ListHeaderComponent, ...p.data.map((item) => p.renderItem({ item }))]; } }));
jest.mock('expo-router', () => ({
  Stack: Object.assign(function Stack() { return null; }, { Screen: 'StackScreen' }),
  useFocusEffect: () => {},
  useLocalSearchParams: () => mockTop().params,
  useNavigation: () => ({ getState: () => ({ routes: mockNav.stack }) }),
  useRoute: () => mockTop(),
  useRouter: () => mockRouter,
}));
jest.mock('expo-web-browser', () => ({ openBrowserAsync: () => {} }));
jest.mock('../components/Press', () => ({ Press: 'Press' }));
jest.mock('../components/Text', () => ({ Text: 'Text' }));
jest.mock('../components/Icon', () => ({ Icon: 'Icon' }));
jest.mock('../components/Cover', () => ({ Cover: 'Cover' }));
jest.mock('../components/controls', () => ({ Button: 'Button', Field: 'Field', IconButton: 'IconButton', Segments: 'Segments', Stars: 'Stars' }));
jest.mock('../components/layout', () => ({ Empty: 'Empty', Figures: 'Figures', Row: 'Row', Screen: 'Screen', Section: 'Section', Sheet: function Sheet(p: { children: unknown; footer: unknown }) { return [p.children, p.footer]; }, useSidePad: () => 20 }));
jest.mock('../components/Menu', () => ({ ActionMenu: 'ActionMenu', TagLinks: 'TagLinks' }));
jest.mock('../components/Badges', () => ({ BadgeRow: 'BadgeRow', cellOfEarned: () => null, cellOfTile: () => null }));
jest.mock('../components/BookGraph', () => ({ BookGraph: 'BookGraph' }));
jest.mock('../components/PageEdge', () => ({ PageEdge: 'PageEdge' }));
jest.mock('../components/NoteRow', () => ({ NoteRow: 'NoteRow' }));
jest.mock('../components/BookActions', () => ({ confirmRemove: () => {} }));
jest.mock('../components/Editions', () => ({ Editions: 'Editions' }));
jest.mock('../components/Ratings', () => ({ Ratings: 'Ratings', ratingLine: () => '' }));
jest.mock('../components/states', () => ({ Loading: 'Loading', Problem: 'Problem' }));
jest.mock('../hooks', () => ({ useToday: () => '2026-12-31' }));
// The author's list answers with one book, so there is a row to go further from.
jest.mock('../hooks/useAsync', () => ({ useAsync: (task: unknown, key: string) => ({ data: task && key.endsWith(':popular') ? [mockOther] : null, loading: false, error: '', reload: () => {} }) }));
jest.mock('../theme', () => ({ CHROME_SCALE: 1.4, TARGET: 44, radius: {}, space: {}, useColors: () => ({ bg: 'page', surface: 'sheet' }) }));
jest.mock('../lib/haptics', () => ({ haptic: { tap: () => {}, select: () => {} } }));
jest.mock('../lib/covers', () => ({ keepCover: async () => {} }));
jest.mock('../lib/store', () => {
  const { readLibrary } = jest.requireActual<typeof import('../lib/db/read')>('../lib/db/read');
  const lib = () => readLibrary(mockState.db!);
  return { database: () => mockState.db, act: (change: (db: unknown) => unknown) => change(mockState.db), useLib: lib, useLive: () => null, useStore: { getState: () => ({ lib: lib() }) } };
});
/* eslint-disable import/first */
import { InBookSheet } from '../components/places';
import { cards } from '../lib/cards';
import { toCard } from '../lib/catalog';
import { readLibrary } from '../lib/db/read';
import { addFromCatalog, catalog } from '../lib/library';
import FoundLayout from '../screens/FoundLayout';
import { draw, forget, type El } from './helpers/draw';
/* eslint-enable import/first */

const made = (work: string, title: string, place: string): Card => ({
  ...toCard({ key: `/works/${work}`, title, author_name: ['Pierce Brown'], author_key: ['OL7A'], cover_i: 1, number_of_pages_median: 400, language: ['eng'], subject: ['Mars'], series_name: ['Red Rising'], series_position: [place] })!,
  description: 'A long story. '.repeat(30),
});
const first = made('OL1W', 'Red Rising', '1');
const mockOther = made('OL2W', 'Golden Son', '2');

/** The page on top, drawn from its route file, with what it keeps held under its own place in the stack. */
function page(): El[] {
  const { key, file } = mockTop();
  const Screen = (jest.requireActual(`../${file}`) as { default: ComponentType }).default;
  return draw(createElement(Screen), () => {}, key);
}
const press = (match: (e: El) => boolean) => {
  const hit = page().find(match);
  if (!hit) throw new Error(`Nothing to press on ${mockTop().file}`);
  hit.props.onPress();
};
const labelled = (label: string) => press((e) => String(e.props.accessibilityLabel ?? e.props.title).startsWith(label));
const heading = () => page().filter((e) => e.type === 'Text' && e.props.accessibilityRole === 'header').map((e) => e.props.children)[0];

const inside = (value: boolean) => { (InBookSheet as unknown as { _currentValue: boolean })._currentValue = value; };

beforeEach(() => {
  mockState.db = memoryDb();
  cards.clear();
  forget();
  cards.set(first.work, first);
  cards.set(mockOther.work, mockOther);
  jest.spyOn(catalog, 'detail').mockResolvedValue(null);
  inside(true);
  mockNav.stack = [];
  mockRouter.push('/found/OL1W');
});

const links: [string, () => void, string][] = [
  ['the author', () => labelled('More books by Pierce Brown'), 'app/found/by.tsx'],
  ['the author button', () => labelled('Find more by Pierce Brown'), 'app/found/by.tsx'],
  ['a subject', () => page().find((e) => e.type === 'TagLinks')!.props.onPress('Mars'), 'app/found/by.tsx'],
  ['the series', () => labelled('Red Rising #1. See the series'), 'app/found/series.tsx'],
];

describe('from a book in Discover', () => {
  test.each(links)('%s opens on top of the book, and back finds it as it was left', (_, open, file) => {
    labelled('Read more');
    open();
    expect(mockNav.stack.map((p) => p.file)).toEqual(['app/found/[work].tsx', file]);
    mockRouter.back();
    expect(heading()).toBe('Red Rising');
    // Still opened out, not a fresh copy of the page.
    expect(page().some((e) => e.type === 'Button' && e.props.title === 'Show less')).toBe(true);
  });

  test('your own copy opens on top of it too, and so does everything further on', async () => {
    await addFromCatalog(first);
    const { id } = readLibrary(mockState.db!).books[0];
    labelled('Red Rising: On your list. Open');
    expect(mockTop()).toMatchObject({ file: 'app/found/book/[id].tsx', params: { id } });
    labelled('More books by Pierce Brown');
    expect(mockTop().file).toBe('app/found/by.tsx');
    mockRouter.back();
    mockRouter.back();
    expect(mockTop()).toMatchObject({ file: 'app/found/[work].tsx', params: { work: 'OL1W' } });
  });

  test('book to author to another book to its series, and all the way back', () => {
    labelled('More books by Pierce Brown');
    labelled('Golden Son by Pierce Brown');
    expect(heading()).toBe('Golden Son');
    labelled('Red Rising #2. See the series');
    expect(mockTop().file).toBe('app/found/series.tsx');
    mockRouter.back();
    expect(heading()).toBe('Golden Son');
    mockRouter.back();
    expect(heading()).toBe('By Pierce Brown');
    mockRouter.back();
    expect(heading()).toBe('Red Rising');
    expect(mockNav.stack).toHaveLength(1);
  });
});

describe("the author's books", () => {
  test('have no search bar and no "Back to Discover", only the list and its order', () => {
    labelled('More books by Pierce Brown');
    const drawn = page();
    expect(drawn.filter((e) => e.type === 'Field' || e.type === 'IconButton')).toEqual([]);
    expect(drawn.filter((e) => e.type === 'Button').map((e) => e.props.title)).not.toContain('Back to Discover');
    expect(drawn.find((e) => e.type === 'Segments')!.props.options.map((o: string[]) => o[1])).toEqual(['Most read', 'Top rated', 'Newest']);
  });

  test('from a library book are a page of the app, not of the sheet', async () => {
    await addFromCatalog(first);
    inside(false);
    mockNav.stack = [];
    mockRouter.push(`/book/${readLibrary(mockState.db!).books[0].id}`);
    labelled('More books by Pierce Brown');
    expect(mockNav.stack.map((p) => p.file)).toEqual(['app/book/[id].tsx', 'app/by.tsx']);
  });
});

describe("the sheet's header", () => {
  const goBack = jest.fn();
  const options = (at: number, name: string) => {
    const routes = [{ key: 'a' }, { key: 'b' }];
    const stack = draw(createElement(FoundLayout)).find((e) => typeof e.props.screenOptions === 'function')!;
    return stack.props.screenOptions({ navigation: { getState: () => ({ routes }), getParent: () => ({ goBack }) }, route: { ...routes[at], name } });
  };

  test('is off on the first book, which has its own Close', () => {
    expect(options(0, '[work]').headerShown).toBe(false);
    expect(page().find((e) => 'closable' in e.props)!.props.closable).toBe(true);
  });

  test.each(['[work]', 'by', 'series', 'book/[id]', 'badges'])('is on for %s opened from it, with Close for the whole sheet', (name) => {
    const o = options(1, name);
    expect(o).toMatchObject({ headerShown: true, headerBackTitle: 'Back' });
    expect(o.headerBackVisible).toBeUndefined();
    expect(o.headerLeft).toBeUndefined();
    const close = o.headerRight() as El;
    expect(close.props.label).toBe('Close');
    goBack.mockClear();
    close.props.onPress();
    expect(goBack).toHaveBeenCalledTimes(1);
  });

  test('a second book leaves Close to the header, so there is one', () => {
    mockRouter.push('/found/OL2W');
    expect(page().find((e) => 'closable' in e.props)!.props.closable).toBe(false);
  });
});
