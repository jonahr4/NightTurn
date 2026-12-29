// The Speed | Progress control on a book's page: which graph shows, and what stands in when there is none.
import { beforeEach, describe, expect, jest, test } from '@jest/globals';
import { createElement } from 'react';
import type { Book, Session } from '../lib/types';
import { draw, forget } from './helpers/draw';

const mockPush = jest.fn();
jest.mock('react', () => ({ ...jest.requireActual<object>('react'), ...jest.requireActual<{ hooks: object }>('./helpers/draw').hooks }));
jest.mock('expo-router', () => ({ useRouter: () => ({ push: mockPush }) }));
jest.mock('react-native', () => ({ View: 'View' }));
jest.mock('../components/charts', () => ({ LineChart: 'LineChart', ProgressChart: 'ProgressChart' }));
jest.mock('../components/controls', () => ({ Button: 'Button', Segments: 'Segments' }));
jest.mock('../components/layout', () => ({ Section: 'Section' }));
jest.mock('../components/SessionPoint', () => ({ SessionPoint: 'SessionPoint' }));
jest.mock('../components/Text', () => ({ Text: 'Text' }));
jest.mock('../theme', () => ({ space: { xs: 4 } }));
/* eslint-disable import/first */
import { BookGraph } from '../components/BookGraph';
/* eslint-enable import/first */

const book = (more: Partial<Book> = {}) => ({ id: 'b1', total_pages: 200, shelf: 'current', finished: '', ...more }) as Book;
const session = (date: string, start_page: number, end_page: number, seconds: number | null = 1200): Session => ({
  id: date, book_id: 'b1', date, at: `${date}T21:00:00.000Z`, start_page, end_page, pages: end_page - start_page, seconds, pace: seconds && seconds / (end_page - start_page),
});
const two = [session('2026-12-20', 0, 20), session('2026-12-22', 20, 50)];

function show(b: Book, sessions: Session[]) {
  const all = draw(createElement(BookGraph, { book: b, sessions, today: '2026-12-29' }));
  const one = (type: string) => all.find((e) => (e.type as unknown) === type)?.props;
  const words = all.filter((e) => (e.type as unknown) === 'Text').map((e) => [e.props.children].flat().join('')).join(' | ');
  return { one, words };
}

beforeEach(() => {
  forget();
  mockPush.mockClear();
});

describe('the graph on a book page', () => {
  test('opens on Speed, marked in percents, and switches to Progress and back', () => {
    let s = show(book(), two);
    expect(s.one('Segments')).toMatchObject({ value: 'speed', options: [['speed', 'Speed'], ['progress', 'Progress']] });
    expect(s.one('LineChart')).toMatchObject({ percents: true, edges: ['Start', 'Halfway', 'End'] });
    s.one('Segments')!.onChange('progress');
    s = show(book(), two);
    expect(s.one('LineChart')).toBeUndefined();
    expect(s.one('ProgressChart')).toMatchObject({ edges: ['Dec 20', 'Today, Dec 29'] });
    s.one('Segments')!.onChange('speed');
    expect(show(book(), two).one('LineChart')).toBeDefined();
  });

  test('a tapped dot says what that day read', () => {
    show(book(), two).one('Segments')!.onChange('progress');
    show(book(), two).one('ProgressChart')!.onSelect('2026-12-22');
    expect(show(book(), two).words).toBe('Dec 22, 2026: 10% to 25% | 30 pages in 1 session');
  });

  test('opens on Progress when there is no speed to draw, and Speed says what it needs', () => {
    const byHand = [session('2026-12-20', 0, 20, null)];
    const s = show(book(), byHand);
    expect(s.one('ProgressChart')).toBeDefined();
    s.one('Segments')!.onChange('speed');
    const speed = show(book(), byHand);
    expect(speed.one('LineChart')).toBeUndefined();
    expect(speed.words).toMatch(/Two timed sessions/);
  });

  test('no sessions: words, not a graph', () => {
    const s = show(book(), []);
    expect(s.one('ProgressChart')).toBeUndefined();
    expect(s.one('Segments')).toBeDefined();
    expect(s.words).toMatch(/No reading logged yet/);
    expect(show(book({ shelf: 'read' }), []).words).toMatch(/No sessions were logged/);
  });

  test('no page count: no percents on Speed, and Progress asks for the pages', () => {
    const b = book({ total_pages: 0 });
    const s = show(b, two);
    expect(s.one('LineChart')!.percents).toBe(false);
    s.one('Segments')!.onChange('progress');
    const p = show(b, two);
    expect(p.one('ProgressChart')).toBeUndefined();
    expect(p.words).toMatch(/needs the page count/);
    p.one('Button')!.onPress();
    expect(mockPush).toHaveBeenCalledWith('/pages/b1');
  });

  test('a finished book ends on its finish date', () => {
    const b = book({ shelf: 'read', finished: '2026-12-22' });
    show(b, two).one('Segments')!.onChange('progress');
    expect(show(b, two).one('ProgressChart')!.edges).toEqual(['Dec 20', 'Dec 22']);
  });
});
