// The series line on a book's page ("Red Rising #2") opens that series: its books from every shelf,
// in order, each opening its own page.
import { beforeEach, describe, expect, jest, test } from '@jest/globals';
import { createElement, type ReactNode } from 'react';
import type { Book, Shelf } from '../lib/types';

type Props = Record<string, any> & { children?: ReactNode };
const mockPush = jest.fn();
const mockParams: Record<string, string> = {};
const mockLib = { books: [] as Book[], sessions: [], notes: [] };
/** The shared parts drawn, in order, with their props. */
const mockDrawn: { type: string; props: Props }[] = [];
function mockPart(type: string) {
  return (props: Props) => {
    mockDrawn.push({ type, props });
    return props.children ?? null;
  };
}

jest.mock('expo-router', () => ({ Stack: { Screen: () => null }, useFocusEffect: () => {}, useLocalSearchParams: () => mockParams, useRouter: () => ({ push: mockPush }) }));
jest.mock('react-native', () => ({ ScrollView: (p: Props) => p.children, View: (p: Props) => p.children, StyleSheet: { hairlineWidth: 1, create: (s: unknown) => s } }));
jest.mock('expo-web-browser', () => ({ openBrowserAsync: () => {} }));
jest.mock('../components/Badges', () => ({ BadgeRow: () => null, cellOfEarned: () => null, cellOfTile: () => null }));
jest.mock('../components/charts', () => ({ LineChart: () => null }));
jest.mock('../components/controls', () => ({ Button: mockPart('Button'), Segments: () => null, Stars: () => null }));
jest.mock('../components/Menu', () => ({ TagLinks: () => null }));
jest.mock('../components/Cover', () => ({ Cover: () => null }));
jest.mock('../components/PageEdge', () => ({ PageEdge: () => null }));
jest.mock('../components/layout', () => ({ Empty: mockPart('Empty'), Figures: () => null, Meter: () => null, Row: mockPart('Row'), Screen: (p: Props) => p.children, Section: mockPart('Section') }));
jest.mock('../components/NoteRow', () => ({ NoteRow: () => null }));
jest.mock('../components/Icon', () => ({ Icon: mockPart('Icon') }));
jest.mock('../components/Press', () => ({ Press: mockPart('Press') }));
jest.mock('../components/SessionPoint', () => ({ SessionPoint: () => null }));
jest.mock('../components/Text', () => ({ Text: mockPart('Text') }));
jest.mock('../components/BookActions', () => ({ confirmRemove: () => {}, BookHold: (p: { children: (hold: object) => ReactNode }) => p.children({}) }));
jest.mock('../hooks', () => ({ useToday: () => '2026-12-28' }));
jest.mock('../lib/badges', () => ({ badgesOnBook: () => [], badgeTile: () => null }));
jest.mock('../lib/db/write', () => ({}));
jest.mock('../lib/insights', () => ({ forecast: () => null }));
jest.mock('../lib/store', () => ({ act: () => {}, useLib: () => mockLib, useLive: () => null }));
jest.mock('../theme', () => ({ space: { xs: 4, sm: 8, md: 12, lg: 16 }, useColors: () => ({}) }));
/* eslint-disable import/first */
import { seriesBooks } from '../lib/series';
import BookScreen from '../screens/Book';
import SeriesScreen from '../screens/Series';
/* eslint-enable import/first */

// The repo has react-dom but not its types.
const { renderToStaticMarkup } = jest.requireActual<{ renderToStaticMarkup: (el: ReactNode) => string }>('react-dom/server');

const book = (id: string, title: string, series: Book['series'], shelf: Shelf = 'want', author = 'Pierce Brown'): Book => ({
  id, title, author, series, shelf, total_pages: 300, current_page: 0, rating: 0, cover: '', target_date: '', added: '', finished: '',
});
const RR = 'Red Rising';
const shelves = () => [
  book('b10', 'Tenth', { name: RR, position: 10 }),
  book('extra', 'Companion', { name: RR, position: null }),
  book('b2', 'Golden Son', { name: RR, position: 2 }),
  book('other', 'Dune', { name: 'Dune', position: 1 }),
  book('b1', 'Red Rising', { name: RR, position: 1 }, 'read'),
  book('half', 'Novella', { name: RR, position: 1.5 }, 'current'),
  book('alone', 'Small Fry', undefined),
];

function draw(screen: () => ReactNode, params: Record<string, string>) {
  mockDrawn.length = 0;
  for (const k of Object.keys(mockParams)) delete mockParams[k];
  Object.assign(mockParams, params);
  renderToStaticMarkup(createElement(screen));
  return (type: string, match: (p: Props) => boolean = () => true) => mockDrawn.filter((d) => d.type === type && match(d.props)).map((d) => d.props);
}
const seriesLink = (find: ReturnType<typeof draw>) => find('Press', (p) => String(p.accessibilityLabel).endsWith('See the series'));

beforeEach(() => {
  mockPush.mockClear();
  mockLib.books = shelves();
});

describe('the series line on a book page', () => {
  test('keeps its words and colour, and a tap opens the series', () => {
    const find = draw(BookScreen, { id: 'b2' });
    const [link] = seriesLink(find);
    expect(link).toMatchObject({ accessibilityRole: 'link', accessibilityLabel: 'Red Rising #2. See the series' });
    expect(find('Text', (p) => p.children === 'Red Rising #2')).toEqual([expect.objectContaining({ variant: 'label', color: 'accent' })]);
    expect(find('Icon', (p) => p.name === 'chevron')).toHaveLength(1);
    link.onPress();
    expect(mockPush.mock.calls).toEqual([[{ pathname: '/series', params: { name: RR } }]]);
  });

  test('is a link for a book with no number in its series', () => {
    const [link] = seriesLink(draw(BookScreen, { id: 'extra' }));
    expect(link.accessibilityLabel).toBe('Red Rising. See the series');
  });

  test('is not there for a book without a series', () => {
    const find = draw(BookScreen, { id: 'alone' });
    expect(seriesLink(find)).toHaveLength(0);
    expect(find('Icon', (p) => p.name === 'chevron')).toHaveLength(0);
  });

  test('leaves "More of" on the page as it was', () => {
    expect(draw(BookScreen, { id: 'b2' })('Section', (p) => p.title === 'More of Red Rising on your shelves')).toHaveLength(1);
  });
});

describe('the series screen', () => {
  test('orders by number, then the ones without a number, and leaves the library as it was', () => {
    const books = shelves();
    expect(seriesBooks(books, RR).map((b) => b.id)).toEqual(['b1', 'half', 'b2', 'b10', 'extra']);
    expect(books).toEqual(shelves());
  });

  test('puts books with the same place in title order', () => {
    const same = [book('z', 'Zed', { name: RR, position: null }), book('a', 'Abe', { name: RR, position: null })];
    expect(seriesBooks(same, RR).map((b) => b.id)).toEqual(['a', 'z']);
  });

  test('is titled with the series and lists its books from every shelf, in order', () => {
    const find = draw(SeriesScreen, { name: RR });
    expect(find('Text', (p) => p.accessibilityRole === 'header').map((p) => p.children)).toEqual([RR]);
    expect(find('Text', (p) => p.children === '5 books on your shelves. Reading: 1, Want to Read: 3, Read: 1')).toHaveLength(1);
    expect(find('Row').map((p) => String(p.label).split(' by ')[0])).toEqual(['Red Rising', 'Novella', 'Golden Son', 'Tenth', 'Companion']);
  });

  test('each book opens its own page', () => {
    for (const row of draw(SeriesScreen, { name: RR })('Row')) row.onPress();
    expect(mockPush.mock.calls.map(([to]) => to)).toEqual(['/book/b1', '/book/half', '/book/b2', '/book/b10', '/book/extra']);
  });

  test('says so once its last book is gone', () => {
    const find = draw(SeriesScreen, { name: 'Gone' });
    expect(find('Row')).toHaveLength(0);
    expect(find('Empty')).toHaveLength(1);
  });
});
