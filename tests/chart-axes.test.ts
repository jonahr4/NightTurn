// The line graphs' axes and touch areas: the arithmetic, then what is drawn from it.
import { beforeEach, describe, expect, jest, test } from '@jest/globals';
import { createElement } from 'react';
import type { Book, Session } from '../lib/types';
import { draw, forget } from './helpers/draw';

jest.mock('react', () => ({ ...jest.requireActual<object>('react'), ...jest.requireActual<{ hooks: object }>('./helpers/draw').hooks }));
jest.mock('react-native', () => ({ View: 'View', StyleSheet: { absoluteFill: {} } }));
jest.mock('react-native-svg', () => ({ __esModule: true, default: 'Svg', Circle: 'Circle', Line: 'Line', Polyline: 'Polyline' }));
jest.mock('../components/Press', () => ({ Press: 'Press' }));
jest.mock('../components/Text', () => ({ Text: 'Text' }));
jest.mock('../theme', () => ({ radius: {}, space: { xs: 4 }, useColors: () => ({ accent: 'accent', dim: 'dim', line: 'line', ink: 'ink', bg: 'bg' }) }));
/* eslint-disable import/first */
import { LineChart, ProgressChart } from '../components/charts';
import { roundSteps, tapZones, tickEvery } from '../lib/axis';
import { bookProgress } from '../lib/bookProgress';
/* eslint-enable import/first */

describe('round steps', () => {
  test('come from the data and take all of it in', () => {
    expect(roundSteps([0.73, 1.06])).toEqual({ ticks: [0.7, 0.8, 0.9, 1, 1.1], decimals: 1 });
    expect(roundSteps([0.44, 0.95])).toEqual({ ticks: [0.4, 0.6, 0.8, 1], decimals: 1 });
    expect(roundSteps([3, 21])).toEqual({ ticks: [0, 5, 10, 15, 20, 25], decimals: 0 });
  });

  test('always two marks or more, at most six, rising, around every value', () => {
    for (const values of [[0], [1], [0.8], [0.803], [0.99, 1.01], [0.001, 0.002], [2, 2], [0.1, 9], [40, 1000]]) {
      const { ticks } = roundSteps(values);
      expect(ticks.length).toBeGreaterThanOrEqual(2);
      expect(ticks.length).toBeLessThanOrEqual(6);
      expect([...new Set(ticks)].sort((a, b) => a - b)).toEqual(ticks);
      expect(ticks[0]).toBeLessThanOrEqual(Math.min(...values));
      expect(ticks[ticks.length - 1]).toBeGreaterThanOrEqual(Math.max(...values));
    }
  });
});

describe('touch areas', () => {
  test('a tap goes to the nearest day, and the finish line starts 28pt clear of the last dot', () => {
    const z = tapZones([50, 60, 100], 44, 390, true);
    expect(z.days).toEqual([{ left: 44, width: 11 }, { left: 55, width: 25 }, { left: 80, width: 48 }]);
    expect(z.finish).toEqual({ left: 128, width: 262 });
  });

  test('a finish a day or two off shares what room there is', () => {
    expect(tapZones([350], 44, 390, true)).toEqual({ days: [{ left: 44, width: 326 }], finish: { left: 370, width: 20 } });
  });

  test('with no finish line the last day has the rest', () => {
    expect(tapZones([50, 100], 44, 390, false)).toEqual({ days: [{ left: 44, width: 31 }, { left: 75, width: 315 }], finish: null });
  });
});

test('every day has a tick until they would touch, then every week', () => {
  expect([10, 2.5, 2.4, 0.3].map(tickEvery)).toEqual([1, 1, 7, 28]);
});

beforeEach(() => forget());
const WIDTH = 350;
/** Draws a chart, lays it out, and draws it again. */
function chart(el: Parameters<typeof draw>[0]) {
  draw(el).find((e) => e.props.onLayout)!.props.onLayout({ nativeEvent: { layout: { width: WIDTH } } });
  const all = draw(el);
  const of = (type: string) => all.filter((e) => (e.type as unknown) === type).map((e) => e.props);
  const texts = of('Text').map((p) => ({ ...p, text: [p.children].flat().join(''), numberOfLines: p.numberOfLines as number, at: Object.assign({}, ...[p.style].flat().filter(Boolean)) }));
  return { of, texts, text: (t: string) => texts.find((x) => x.text === t) };
}

describe('the speed graph', () => {
  const points = [{ id: 'a', x: 0, y: 0.73, label: 'a' }, { id: 'b', x: 1, y: 1.06, label: 'b' }];
  const el = (percents: boolean) => createElement(LineChart, { points, average: 0.9, selected: null, onSelect: () => {}, edges: ['Start', 'End'], label: 'Speed', percents });

  test('names its axis and centres 0% and 100% on their lines, under the dots there', () => {
    const c = chart(el(true));
    expect(c.text('pages/min')).toBeDefined();
    expect(c.texts.map((t) => t.text)).toEqual(expect.arrayContaining(['0.7', '1.1', '0%', '20%', '80%', '100%']));
    expect(c.text('90%')).toBeUndefined();
    const lines = c.of('Line').filter((l) => l.x1 === l.x2).map((l) => l.x1);
    expect(lines).toHaveLength(11);
    c.of('Circle').forEach((dot, i) => {
      const { at } = c.text(['0%', '100%'][i])!;
      expect(dot.cx).toBeCloseTo(lines[i * 10]);
      expect(at.left + at.width / 2).toBeCloseTo(dot.cx);
    });
  });

  test('without percents it has the words instead', () => {
    const c = chart(el(false));
    expect(c.text('100%')).toBeUndefined();
    expect(c.text('Start')).toBeDefined();
  });
});

describe('the progress graph', () => {
  const book = { total_pages: 200, shelf: 'current', finished: '' } as Book;
  const read = (date: string, start_page: number, end_page: number) => ({ id: date, date, at: `${date}T21:00:00.000Z`, start_page, end_page, pages: end_page - start_page }) as Session;
  const list = [read('2026-12-20', 0, 20), read('2026-12-24', 20, 100)];
  const el = (expected: string | null, onSelect: (d: string) => void = () => {}) =>
    createElement(ProgressChart, { progress: bookProgress(book, list, '2026-12-29', expected)!, selected: null, onSelect, edges: ['Start', 'Finish'], finish: 'Expected finish January 8', label: 'Progress' });

  test('is one straight line from 0% through each dot', () => {
    const c = chart(el(null));
    const route = String(c.of('Polyline')[0].points).split(' ').map((p) => p.split(',').map(Number));
    const dots = c.of('Circle').map((d) => [d.cx, d.cy]);
    expect(route).toEqual([[44, 190], ...dots]);
  });

  test('ticks every day from the first one read, taller for days read', () => {
    const ticks = chart(el(null)).of('Line').filter((l) => l.x1 === l.x2);
    const tall = ticks.filter((l) => l.stroke === 'accent');
    const short = ticks.filter((l) => l.stroke === 'dim');
    expect([short.length, tall.length]).toEqual([10, 2]);
    expect(tall[0].x1).toBeCloseTo(short[0].x1);
    expect(tall[0].y2).toBeGreaterThan(short[0].y2);
  });

  test('names its axis and keeps every figure on one line, clear of the next', () => {
    const c = chart(el(null));
    expect(c.text('Percent complete')).toBeDefined();
    const figures = c.texts.filter((t) => t.text.endsWith('%'));
    expect(figures.map((t) => t.text)).toEqual(['0%', '20%', '40%', '60%', '80%', '100%']);
    expect(figures.every((t) => t.numberOfLines === 1)).toBe(true);
    figures.slice(1).forEach((t, i) => expect(figures[i].at.top - t.at.top).toBeGreaterThan(t.at.lineHeight));
  });

  test('a dotted line from the last dot to 100% at the finish, with its own touch area', () => {
    const picked: string[] = [];
    const c = chart(el('2027-01-08', (d) => picked.push(d)));
    const dotted = c.of('Line').find((l) => l.strokeDasharray)!;
    const last = c.of('Circle')[1];
    expect([dotted.x1, dotted.y1, dotted.x2, dotted.y2]).toEqual([last.cx, last.cy, WIDTH - 10, 10]);
    const press = c.of('Press');
    expect(press).toHaveLength(3);
    expect(press[2].accessibilityLabel).toBe('Expected finish January 8');
    expect(press[2].style.left).toBeGreaterThanOrEqual(last.cx + 28);
    press.forEach((p) => p.onPress());
    expect(picked).toEqual(['2026-12-20', '2026-12-24', 'finish']);
    expect(chart(el(null)).of('Line').some((l) => l.strokeDasharray)).toBe(false);
  });
});
