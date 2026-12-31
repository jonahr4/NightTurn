// A book opened from Discover and the same book opened from the library show the same facts, and on both
// the author's name opens that author's books. Both screens are the real ones, on a test database.
import { beforeEach, describe, expect, jest, test } from '@jest/globals';
import { createElement } from 'react';
import type { Card } from '../lib/catalog';
import { memoryDb } from './sqlite';

const mockState: { db: ReturnType<typeof memoryDb> | null; params: object } = { db: null, params: {} };
const mockCalls: unknown[][] = [];
const mockRouter = { push: (to: unknown) => mockCalls.push(['push', to]), dismissAll: () => mockCalls.push(['dismissAll']) };
/** What each lookup has answered, by its key; one that is not here found nothing. */
const mockAnswers = new Map<string, unknown>();
const mockAsked: string[] = [];

jest.mock('react', () => ({ ...(jest.requireActual('react') as object), ...(jest.requireActual('./helpers/draw') as { hooks: object }).hooks, useCallback: (f: unknown) => f }));
jest.mock('react-native', () => ({ ScrollView: 'ScrollView', View: 'View', StyleSheet: { hairlineWidth: 1, create: (s: object) => s } }));
jest.mock('expo-router', () => ({ Stack: { Screen: 'StackScreen' }, useFocusEffect: () => {}, useLocalSearchParams: () => mockState.params, useNavigation: () => ({ getState: () => ({ routes: [{ key: 'only' }] }) }), useRoute: () => ({ key: 'only' }), useRouter: () => mockRouter }));
jest.mock('expo-web-browser', () => ({ openBrowserAsync: () => {} }));
jest.mock('../components/Press', () => ({ Press: 'Press' }));
jest.mock('../components/Text', () => ({ Text: 'Text' }));
jest.mock('../components/Icon', () => ({ Icon: 'Icon' }));
jest.mock('../components/Cover', () => ({ Cover: 'Cover' }));
jest.mock('../components/controls', () => ({ Button: 'Button', Segments: 'Segments', Stars: 'Stars' }));
jest.mock('../components/layout', () => ({ Empty: 'Empty', Figures: 'Figures', Row: 'Row', Screen: 'Screen', Section: 'Section', Sheet: 'Sheet' }));
jest.mock('../components/Menu', () => ({ ActionMenu: 'ActionMenu', TagLinks: 'TagLinks' }));
jest.mock('../components/Badges', () => ({ BadgeRow: 'BadgeRow', cellOfEarned: () => null, cellOfTile: () => null }));
jest.mock('../components/charts', () => ({ LineChart: 'LineChart' }));
jest.mock('../components/PageEdge', () => ({ PageEdge: 'PageEdge' }));
jest.mock('../components/NoteRow', () => ({ NoteRow: 'NoteRow' }));
jest.mock('../components/SessionPoint', () => ({ SessionPoint: 'SessionPoint' }));
jest.mock('../components/BookActions', () => ({ confirmRemove: () => {} }));
jest.mock('../components/Editions', () => ({ Editions: 'Editions' }));
jest.mock('../components/Ratings', () => ({ Ratings: 'Ratings', ratingLine: () => '' }));
jest.mock('../components/states', () => ({ Loading: 'Loading', Problem: 'Problem' }));
jest.mock('../hooks', () => ({ useToday: () => '2026-12-30' }));
jest.mock('../hooks/useAsync', () => ({
  useAsync: (task: unknown, key: string) => {
    if (task) mockAsked.push(key);
    return { data: (task && mockAnswers.get(key)) || null, loading: false, error: '', reload: () => {} };
  },
}));
jest.mock('../theme', () => ({ CHROME_SCALE: 1.4, TARGET: 44, radius: {}, space: {}, useColors: () => ({}) }));
jest.mock('../lib/haptics', () => ({ haptic: { tap: () => {}, select: () => {} } }));
jest.mock('../lib/covers', () => ({ keepCover: async () => {} }));
jest.mock('../lib/store', () => {
  const { readLibrary } = jest.requireActual<typeof import('../lib/db/read')>('../lib/db/read');
  const lib = () => readLibrary(mockState.db!);
  return { database: () => mockState.db, act: (change: (db: unknown) => unknown) => change(mockState.db), useLib: lib, useLive: () => null, useStore: { getState: () => ({ lib: lib() }) } };
});
/* eslint-disable import/first */
import { AboutBook, BookHead } from '../components/BookInfo';
import { infoOfBook, infoOfCard } from '../lib/bookInfo';
import { cards } from '../lib/cards';
import { googleCard, toCard } from '../lib/catalog';
import { readLibrary } from '../lib/db/read';
import { addFromCatalog, catalog } from '../lib/library';
import BookScreen from '../screens/Book';
import Found from '../screens/Found';
import { draw, forget, type El } from './helpers/draw';
/* eslint-enable import/first */

const omens: Card = {
  ...toCard({
    key: '/works/OL60W', title: 'Good Omens', author_name: ['Terry Pratchett', 'Neil Gaiman'], author_key: ['OL25712A', 'OL53305A'], cover_i: 7, number_of_pages_median: 400,
    language: ['eng'], first_publish_year: 1990, ratings_average: 4.2, ratings_count: 900, subject: ['Humor', 'Angels'], series_name: ['Omens'], series_position: ['1'],
    editions: { docs: [{ key: '/books/OL61M', title: 'Good Omens', isbn: ['9780060853983'], language: ['eng'] }] },
  })!,
  publisher: 'Workman',
  description: 'The end of the world is on a Saturday.',
};

const discover = (card: Card) => {
  cards.set(card.work, card);
  mockState.params = { work: card.work };
  return draw(createElement(Found));
};
const library = () => {
  mockState.params = { id: readLibrary(mockState.db!).books[0].id };
  return draw(createElement(BookScreen));
};
const authorLink = (drawn: El[]) => drawn.find((e) => e.type === 'Press' && String(e.props.accessibilityLabel).startsWith('More books by'));
const words = (x: unknown): string => (Array.isArray(x) ? x.map(words).join('') : typeof x === 'string' || typeof x === 'number' ? String(x) : '');
/** Everything the shared header and About section say, bar the page lines each screen puts in itself. */
const said = (drawn: El[]) => {
  const head = drawn.find((e) => e.type === BookHead)!;
  const about = drawn.find((e) => e.type === AboutBook)!;
  const parts = [...draw(createElement(BookHead, { ...head.props, children: null } as never)), ...draw(createElement(AboutBook, about.props as never))];
  return parts.flatMap((e) => (e.type === 'Text' ? [words(e.props.children)] : e.type === 'TagLinks' ? [e.props.tags.join()] : []));
};
const authorPage = ['push', { pathname: '/by', params: { author: 'OL25712A', name: 'Terry Pratchett' } }];

beforeEach(() => {
  mockState.db = memoryDb();
  mockCalls.length = mockAsked.length = 0;
  mockAnswers.clear();
  cards.clear();
  forget();
  // Adding asks for full details first. The card is enough here, and no test waits on the network.
  jest.spyOn(catalog, 'detail').mockResolvedValue(null);
});

describe('the author', () => {
  test('on a Discover book opens their books, and leaves the book open', () => {
    const link = authorLink(discover(omens))!;
    expect(link.props).toMatchObject({ accessibilityRole: 'link', accessibilityLabel: 'More books by Terry Pratchett' });
    link.props.onPress();
    expect(mockCalls).toEqual([authorPage]);
    // The key came with the book: nothing had to be looked up.
    expect(mockAsked).toEqual(['OL60W']);
  });

  test('on a library book opens the same page, and closes nothing', async () => {
    await addFromCatalog(omens);
    authorLink(library())!.props.onPress();
    expect(mockCalls).toEqual([authorPage]);
  });

  test('the button further down goes to the same place on both', async () => {
    const more = (drawn: El[]) => drawn.find((e) => e.type === 'Button' && e.props.title === 'Find more by Terry Pratchett')!;
    more(discover(omens)).props.onPress();
    await addFromCatalog(omens);
    more(library()).props.onPress();
    expect(mockCalls).toEqual([authorPage, authorPage]);
  });

  const google = googleCard({ id: 'v1', title: 'Good Omens', authors: ['Terry Pratchett'], publisher: '', year: '', pages: 0, isbn: '', hasCover: false, english: true, categories: [], description: '', rating: 0, ratings_count: 0, link: '' } as never);

  test('of a book only Google lists is looked up by name', () => {
    mockAnswers.set('Terry Pratchett', 'OL25712A');
    authorLink(discover(google))!.props.onPress();
    expect(mockCalls).toEqual([authorPage]);
  });

  test('stays plain text when Open Library has nobody by that name', () => {
    const drawn = discover(google);
    expect(mockAsked).toContain('Terry Pratchett');
    expect(authorLink(drawn)).toBeUndefined();
    expect(said(drawn)).toContain('Terry Pratchett');
  });

  test('is kept when the full details come back without one', () => {
    mockAnswers.set('OL60W', { ...omens, author: '', author_keys: [] });
    expect(authorLink(discover(omens))!.props.accessibilityLabel).toBe('More books by Terry Pratchett');
  });
});

describe('the same facts on both pages', () => {
  test('a Discover book reads the same after it is added', async () => {
    const before = said(discover(omens));
    expect(before).toEqual([
      'Good Omens',
      'Terry Pratchett, Neil Gaiman',
      'Omens #1',
      'Readers rate it 4.2 (900 ratings on Open Library)',
      'The end of the world is on a Saturday.',
      'First published 1990, Workman, ISBN 9780060853983',
      'Humor,Angels',
    ]);
    await addFromCatalog(omens);
    expect(said(library())).toEqual(before);
  });

  test('a chosen printing brings its own publisher and ISBN to both', async () => {
    const edition = { key: 'OL9M', title: 'Good Omens', publisher: 'Gollancz', year: '2014', pages: 416, isbn: '9781473200852', coverId: null, format: '', audio: false, languages: ['eng'] };
    expect(infoOfCard(omens, edition)).toMatchObject({ publisher: 'Gollancz', isbn: '9781473200852' });
    await addFromCatalog(omens, edition);
    expect(infoOfBook(readLibrary(mockState.db!).books[0])).toEqual(infoOfCard(omens, edition));
  });
});
