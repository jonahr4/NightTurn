// The Progress | Speed control on a book's page: which graph shows, and what stands in when there is none.
import { beforeEach, describe, expect, jest, test } from '@jest/globals';
import { createElement } from 'react';
import type { Forecast } from '../lib/insights';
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
jest.mock('../theme', () => ({ space: { xs: 4, md: 12 }, useColors: () => ({ accent: 'orange' }) }));
/* eslint-disable import/first */
import { BookGraph } from '../components/BookGraph';
/* eslint-enable import/first */

const book = (more: Partial<Book> = {}) => ({ id: 'b1', total_pages: 200, shelf: 'current', finished: '', ...more }) as Book;
const session = (date: string, start_page: number, end_page: number, seconds: number | null = 1200): Session => ({
  id: date, book_id: 'b1', date, at: `${date}T21:00:00.000Z`, start_page, end_page, pages: end_page - start_page, seconds, pace: seconds && seconds / (end_page - start_page),
});
const two = [session('2026-12-20', 0, 20), session('2026-12-22', 20, 50)];

const rhythm: Forecast = { left: 150, seconds: 9000, date: '2027-01-09', nights: 6, perNight: 25, basis: 'rhythm' };

function show(b: Book, sessions: Session[], forecast: Forecast | null = null) {
  const all = draw(createElement(BookGraph, { book: b, sessions, today: '2026-12-29', forecast }));
  const one = (type: string) => all.find((e) => (e.type as unknown) === type)?.props;
  const words = all.filter((e) => (e.type as unknown) === 'Text').map((e) => [e.props.children].flat().join('')).join(' | ');
  // The accent bar beside the detail.
  const ruled = all.some((e) => [e.props.style].flat().some((x) => x?.borderLeftWidth && x.borderColor === 'orange'));
  return { one, words, ruled };
}

beforeEach(() => {
  forget();
  mockPush.mockClear();
});

describe('the graph on a book page', () => {
  test('a book being read opens on Progress, on the left, and switches to Speed and back', () => {
    let s = show(book(), two);
    expect(s.one('Segments')).toMatchObject({ value: 'progress', options: [['progress', 'Progress'], ['speed', 'Speed']] });
    expect(s.one('LineChart')).toBeUndefined();
    expect(s.one('ProgressChart')).toMatchObject({ edges: ['Start', 'Today'] });
    s.one('Segments')!.onChange('speed');
    s = show(book(), two);
    expect(s.one('ProgressChart')).toBeUndefined();
    expect(s.one('LineChart')).toMatchObject({ percents: true, edges: ['Start', 'Halfway', 'End'] });
    s.one('Segments')!.onChange('progress');
    expect(show(book(), two).one('ProgressChart')).toBeDefined();
  });

  test('a finished book still opens on Speed, on the left', () => {
    const s = show(book({ shelf: 'read', finished: '2026-12-22' }), two);
    expect(s.one('Segments')).toMatchObject({ value: 'speed', options: [['speed', 'Speed'], ['progress', 'Progress']] });
    expect(s.one('LineChart')).toBeDefined();
  });

  test('a tapped dot says what that day read, beside the accent bar', () => {
    // Nothing tapped, nothing said: no hint and no coverage bar.
    expect(show(book(), two)).toMatchObject({ words: '', ruled: false });
    show(book(), two).one('ProgressChart')!.onSelect('2026-12-22');
    expect(show(book(), two)).toMatchObject({ words: 'Dec 22, 2026: 10% to 25% | 30 pages in 1 session', ruled: true });
  });

  test('a book being read runs to its expected finish, and the dotted line says why', () => {
    const chart = show(book(), two, rhythm).one('ProgressChart')!;
    expect(chart).toMatchObject({ edges: ['Start', 'Finish'], finish: 'Expected finish January 9', progress: { expected: '2027-01-09' } });
    chart.onSelect('finish');
    expect(show(book(), two, rhythm)).toMatchObject({ words: 'Expected finish January 9 | Based on the 150 pages left and how much you have read, in any book, over the last two weeks.', ruled: true });
    const nightly = { ...rhythm, basis: 'nightly' as const, date: '2028-01-09' };
    expect(show(book(), two, nightly).words).toBe('Expected finish January 9, 2028 | Based on the 150 pages left at your usual 25 pages a night, reading every night from now.');
  });

  test('the session under Speed has no cover here', () => {
    show(book(), two).one('Segments')!.onChange('speed');
    expect(show(book(), two).one('SessionPoint')).toMatchObject({ cover: false });
  });

  test('with no speed to draw, every book opens on Progress, and Speed says what it needs', () => {
    const byHand = [session('2026-12-20', 0, 20, null)];
    expect(show(book({ shelf: 'read', finished: '2026-12-20' }), byHand).one('ProgressChart')).toBeDefined();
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
    const p = show(b, two);
    expect(p.one('ProgressChart')).toBeUndefined();
    expect(p.words).toMatch(/needs the page count/);
    p.one('Button')!.onPress();
    expect(mockPush).toHaveBeenCalledWith('/pages/b1');
    p.one('Segments')!.onChange('speed');
    expect(show(b, two).one('LineChart')!.percents).toBe(false);
  });

  test('a finished book ends on its finish date', () => {
    const b = book({ shelf: 'read', finished: '2026-12-22' });
    show(b, two).one('Segments')!.onChange('progress');
    expect(show(b, two).one('ProgressChart')!.edges).toEqual(['Start', 'Finish']);
  });
});
