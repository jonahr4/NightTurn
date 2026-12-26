// The author's name on a book's page opens that author's books in Discover, the same place as the
// "Find more by" button. Without an Open Library author key it is plain text.
import { beforeEach, describe, expect, jest, test } from '@jest/globals';
import { createElement, type ReactNode } from 'react';
import type { Book } from '../lib/types';

type Props = Record<string, unknown> & { children?: ReactNode };
const mockPush = jest.fn();
const mockLib = { books: [] as unknown[], sessions: [], notes: [] };
/** Every Press, Button and Text drawn, with its props. */
const mockDrawn: { type: string; props: Props }[] = [];
function mockPart(type: string) {
  return (props: Props) => {
    mockDrawn.push({ type, props });
    return props.children ?? null;
  };
}

jest.mock('expo-router', () => ({ Stack: { Screen: () => null }, useFocusEffect: () => {}, useLocalSearchParams: () => ({ id: 'b1' }), useRouter: () => ({ push: mockPush }) }));
jest.mock('react-native', () => ({ ScrollView: (p: Props) => p.children, View: (p: Props) => p.children }));
jest.mock('expo-web-browser', () => ({ openBrowserAsync: () => {} }));
jest.mock('../components/Badges', () => ({ BadgeRow: () => null, cellOfEarned: () => null, cellOfTile: () => null }));
jest.mock('../components/BookRow', () => ({ bookStatus: () => '', seriesText: () => '' }));
jest.mock('../components/charts', () => ({ LineChart: () => null }));
jest.mock('../components/controls', () => ({ Button: mockPart('Button'), Segments: () => null, Stars: () => null }));
jest.mock('../components/Menu', () => ({ TagLinks: () => null }));
jest.mock('../components/Cover', () => ({ Cover: () => null }));
jest.mock('../components/PageEdge', () => ({ PageEdge: () => null }));
jest.mock('../components/layout', () => ({ Empty: () => null, Figures: () => null, Row: () => null, Screen: (p: Props) => p.children, Section: (p: Props) => p.children }));
jest.mock('../components/NoteRow', () => ({ NoteRow: () => null }));
jest.mock('../components/Icon', () => ({ Icon: () => null }));
jest.mock('../components/Press', () => ({ Press: mockPart('Press') }));
jest.mock('../components/SessionPoint', () => ({ SessionPoint: () => null }));
jest.mock('../components/Text', () => ({ Text: mockPart('Text') }));
jest.mock('../components/BookActions', () => ({ confirmRemove: () => {} }));
jest.mock('../hooks', () => ({ useToday: () => '2026-12-26' }));
jest.mock('../lib/badges', () => ({ badgesOnBook: () => [], badgeTile: () => null }));
jest.mock('../lib/db/write', () => ({}));
jest.mock('../lib/insights', () => ({ forecast: () => null }));
jest.mock('../lib/store', () => ({ act: () => {}, useLib: () => mockLib, useLive: () => null }));
jest.mock('../theme', () => ({ space: { xs: 4, md: 12, lg: 16 }, useColors: () => ({}) }));
/* eslint-disable import/first */
import BookScreen from '../screens/Book';
/* eslint-enable import/first */

// The repo has react-dom but not its types.
const { renderToStaticMarkup } = jest.requireActual<{ renderToStaticMarkup: (el: ReactNode) => string }>('react-dom/server');

function draw(book: Partial<Book>) {
  mockLib.books = [{ id: 'b1', title: 'Good Omens', author: 'Terry Pratchett', shelf: 'want', current_page: 0, total_pages: 0, meta: {}, ...book }];
  renderToStaticMarkup(createElement(BookScreen));
  const find = (type: string, match: (p: Props) => boolean) => mockDrawn.filter((d) => d.type === type && match(d.props)).map((d) => d.props);
  return {
    link: find('Press', (p) => String(p.accessibilityLabel).startsWith('More books by'))[0],
    button: find('Button', (p) => String(p.title).startsWith('Find more by'))[0],
    name: find('Text', (p) => p.children === mockLib.books.map((b) => (b as Book).author)[0]),
  };
}

beforeEach(() => {
  mockPush.mockClear();
  mockDrawn.length = 0;
});

describe('the author on a book page', () => {
  test('is a link to the same Discover list as the "Find more by" button', () => {
    const { link, button, name } = draw({ meta: { author_keys: ['OL25712A'] } });
    expect(link).toMatchObject({ accessibilityRole: 'link', accessibilityLabel: 'More books by Terry Pratchett' });
    expect(name).toHaveLength(1);
    // Tappable, but the same colour as a plain author name.
    expect(name[0].color).toBeUndefined();
    (link.onPress as () => void)();
    (button.onPress as () => void)();
    expect(mockPush.mock.calls[0]).toEqual([{ pathname: '/discover', params: { author: 'OL25712A', name: 'Terry Pratchett' } }]);
    expect(mockPush.mock.calls[1]).toEqual(mockPush.mock.calls[0]);
  });

  test('with several authors shows them all and opens the first', () => {
    const { link, name } = draw({ author: 'Terry Pratchett, Neil Gaiman', meta: { author_keys: ['OL25712A', 'OL53305A'] } });
    expect(name).toHaveLength(1);
    expect(link.accessibilityLabel).toBe('More books by Terry Pratchett');
    (link.onPress as () => void)();
    expect(mockPush).toHaveBeenCalledWith({ pathname: '/discover', params: { author: 'OL25712A', name: 'Terry Pratchett' } });
  });

  test.each([['no details', undefined], ['no author keys', {}], ['an empty list of keys', { author_keys: [] }]])('stays plain text with %s', (_, meta) => {
    const { link, button, name } = draw({ meta });
    expect(link).toBeUndefined();
    expect(button).toBeUndefined();
    expect(name).toHaveLength(1);
    expect(name[0].color).toBeUndefined();
  });
});
