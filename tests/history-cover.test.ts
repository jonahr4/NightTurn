// History's session rows show the book's cover, drawn the same way as the book's row on Books.
import { describe, expect, jest, test } from '@jest/globals';
import type { ReactElement, ReactNode } from 'react';
import { StyleSheet, type StyleProp, type ViewStyle } from 'react-native';
import type { Book, Session } from '../lib/types';

jest.mock('@shopify/flash-list', () => ({ FlashList: () => null }));
jest.mock('expo-router', () => ({ useRouter: () => ({}) }));
jest.mock('react-native-reanimated', () => ({ __esModule: true, default: { View: () => null }, ReduceMotion: {}, ZoomIn: {} }));
jest.mock('../components/Cover', () => ({ Cover: function Cover() { return null; } }));
jest.mock('../components/Press', () => ({ Press: function Press() { return null; } }));
jest.mock('../components/controls', () => ({ Button: () => null, Field: () => null, IconButton: () => null, Segments: () => null, Stars: () => null }));
jest.mock('../components/layout', () => ({ Empty: () => null, Panel: () => null, Row: function Row() { return null; }, Meter: () => null }));
jest.mock('../components/Masthead', () => ({ PageTitle: () => null, TopBar: () => null }));
jest.mock('../components/NoteRow', () => ({ NoteRow: () => null }));
jest.mock('../components/Text', () => ({ Text: () => null }));
jest.mock('../components/ThumbBar', () => ({ ThumbBar: () => null, useThumbRoom: () => 0 }));
jest.mock('../lib/store', () => ({ useLib: () => ({}) }));
jest.mock('../theme', () => ({ space: { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, side: 20 }, useColors: () => ({ line: '#ccc' }) }));
/* eslint-disable import/first */
import { BookRow } from '../components/BookRow';
import { Cover } from '../components/Cover';
import { SessionRow } from '../screens/History';
/* eslint-enable import/first */

type El = ReactElement<Record<string, unknown>>;

/** Every element in a tree, including the ones passed as props (Row's leading and trailing). */
function elements(node: ReactNode): El[] {
  if (Array.isArray(node)) return node.flatMap(elements);
  if (!node || typeof node !== 'object' || !('props' in node)) return [];
  const el = node as El;
  const inside = Object.values(el.props).flatMap((v) => elements(v as ReactNode));
  return [el, ...inside];
}

const covers = (node: ReactNode) => elements(node).filter((e) => e.type === Cover);
/** Call a memo component's function to get the tree it returns, without a renderer. */
const draw = (C: unknown, props: object) => (C as { type: (p: object) => ReactNode }).type(props);

const book = { id: 'b1', title: 'Middlemarch', author: 'George Eliot', cover: 'https://covers.openlibrary.org/b/id/1-M.jpg', shelf: 'current', current_page: 120, total_pages: 800 } as unknown as Book;
const session = { id: 's1', book_id: 'b1', date: '2026-12-05', at: '2026-12-05T21:00:00', start_page: 100, end_page: 120, pages: 20, seconds: 1500, pace: 75 } as unknown as Session;

describe('History session row cover', () => {
  test('shows the book cover, the same way as the book on Books', () => {
    const inHistory = covers(draw(SessionRow, { session, book, hasNote: false, average: 80, onPress: () => {} }));
    const onBooks = covers(draw(BookRow, { book, onPress: () => {} }));
    expect(inHistory).toHaveLength(1);
    expect(onBooks).toHaveLength(1);
    expect(inHistory[0].props).toEqual(onBooks[0].props);
    expect(inHistory[0].props.book).toBe(book);
  });

  test('a session whose book is gone gets the plain stand-in cover', () => {
    const [cover] = covers(draw(SessionRow, { session, book: undefined, hasNote: false, average: null, onPress: () => {} }));
    // No author and no picture: Cover draws its clothbound stand-in with the title, as for a coverless book.
    expect(cover.props.book).toEqual({ title: 'Unknown book', cover: '' });
  });

  test('the cover sits after the date, before the title', () => {
    const tree = draw(SessionRow, { session, book, hasNote: false, average: 80, onPress: () => {} }) as El;
    const leading = elements(tree.props.leading as ReactNode);
    const order = leading.filter((e) => e.type === Cover || (e.props.variant === 'figure'));
    expect(order.map((e) => (e.type === Cover ? 'cover' : 'date'))).toEqual(['date', 'cover']);
  });

  test('the day number and weekday are centred together beside the cover', () => {
    const tree = draw(SessionRow, { session, book, hasNote: false, average: 80, onPress: () => {} }) as El;
    const leading = tree.props.leading as El;
    const [date, cover] = elements(leading.props.children as ReactNode).filter((e) => e.type === Cover || (e.props.style as { width?: number })?.width === 44);
    expect(StyleSheet.flatten(leading.props.style as StyleProp<ViewStyle>)).toMatchObject({ alignItems: 'center' });
    expect((date.props.style as { marginTop?: number }).marginTop).toBeUndefined();
    expect(cover.type).toBe(Cover);
  });
});
