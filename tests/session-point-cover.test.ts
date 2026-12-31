// The session under a Speed chart shows its book's cover, drawn the same way as on History.
import { beforeEach, describe, expect, jest, test } from '@jest/globals';
import type { ReactElement, ReactNode } from 'react';
import type { Book, Session } from '../lib/types';

const mockPush = jest.fn();
const mockLib: { books: unknown[]; sessions: unknown[] } = { books: [], sessions: [] };
jest.mock('@shopify/flash-list', () => ({ FlashList: () => null }));
jest.mock('expo-router', () => ({ useRouter: () => ({ push: mockPush }) }));
jest.mock('react-native-reanimated', () => ({ __esModule: true, default: { View: () => null }, ReduceMotion: {}, ZoomIn: {} }));
jest.mock('../components/Cover', () => ({ Cover: function Cover() { return null; } }));
jest.mock('../components/controls', () => ({ Button: () => null, Field: () => null, IconButton: () => null, Segments: () => null }));
jest.mock('../components/layout', () => ({ Empty: () => null, Panel: () => null, Row: function Row() { return null; } }));
jest.mock('../components/Masthead', () => ({ PageTitle: () => null, TopBar: () => null }));
jest.mock('../components/NoteRow', () => ({ NoteRow: () => null }));
jest.mock('../components/Text', () => ({ Text: () => null }));
jest.mock('../components/ThumbBar', () => ({ ThumbBar: () => null, useThumbRoom: () => 0 }));
jest.mock('../lib/store', () => ({ useLib: () => mockLib }));
jest.mock('../theme', () => ({ space: { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, side: 20 }, useColors: () => ({ line: '#ccc', accent: 'orange' }) }));
/* eslint-disable import/first */
import { Cover } from '../components/Cover';
import { Row } from '../components/layout';
import { SessionPoint } from '../components/SessionPoint';
import { SessionRow } from '../screens/History';
/* eslint-enable import/first */

type El = ReactElement<Record<string, unknown>>;

/** Every element in a tree, including the ones passed as props (Row's leading). */
function elements(node: ReactNode): El[] {
  if (Array.isArray(node)) return node.flatMap(elements);
  if (!node || typeof node !== 'object' || !('props' in node)) return [];
  const el = node as El;
  return [el, ...Object.values(el.props).flatMap((v) => elements(v as ReactNode))];
}
const covers = (node: ReactNode) => elements(node).filter((e) => e.type === Cover);

const book = { id: 'b1', title: 'Middlemarch', author: 'George Eliot', cover: 'https://covers.openlibrary.org/b/id/1-M.jpg', shelf: 'current', current_page: 120, total_pages: 800 } as unknown as Book;
const session = { id: 's1', book_id: 'b1', date: '2026-12-05', at: '2026-12-05T21:00:00', start_page: 100, end_page: 120, pages: 20, seconds: 1500, pace: 75 } as unknown as Session;

beforeEach(() => {
  mockPush.mockClear();
  mockLib.books = [book];
  mockLib.sessions = [session];
});

describe('Session under a Speed chart', () => {
  test('leads with the book cover, the same as History', () => {
    const row = SessionPoint({ id: 's1' }) as El;
    const inHistory = covers((SessionRow as unknown as { type: (p: object) => ReactNode }).type({ session, book, hasNote: false, average: 80, onPress: () => {} }));
    const here = covers(row.props.leading as ReactNode);
    expect(here).toHaveLength(1);
    expect(inHistory).toHaveLength(1);
    expect(here[0].props).toEqual(inHistory[0].props);
    expect(here[0].props.book).toBe(book);
  });

  test('the cover stands in for the accent bar; without a cover the bar stays', () => {
    const withCover = SessionPoint({ id: 's1' }) as El;
    expect(covers(withCover)).toHaveLength(1);
    expect(elements(withCover.props.children as ReactNode)[0].props.style).not.toEqual(expect.objectContaining({ borderLeftWidth: 2 }));
    const noCover = SessionPoint({ id: 's1', cover: false }) as El;
    expect(covers(noCover)).toHaveLength(0);
    expect(elements(noCover.props.children as ReactNode)[0].props.style).toContainEqual(expect.objectContaining({ borderLeftWidth: 2, borderColor: 'orange' }));
  });

  test('keeps its label and still opens the session', () => {
    const row = SessionPoint({ id: 's1' }) as El;
    expect(row.type).toBe(Row);
    expect(row.props.label).toMatch(/2026.*, Middlemarch, 0\.80 pages a minute, 20 pages in 25:00\. /);
    (row.props.onPress as () => void)();
    expect(mockPush).toHaveBeenCalledWith('/session/s1');
  });

  test('a session whose book is gone shows its words with no cover', () => {
    mockLib.books = [];
    const row = SessionPoint({ id: 's1' }) as El;
    expect(row.type).toBe(Row);
    expect(covers(row)).toHaveLength(0);
  });

  test('with no point tapped there is only the hint', () => {
    const hint = SessionPoint({ id: null }) as El;
    expect(hint.type).not.toBe(Row);
    expect(covers(hint)).toHaveLength(0);
  });
});
