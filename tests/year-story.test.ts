import { describe, expect, test } from '@jest/globals';
import { bestMonth, share, yearStory } from '../lib/yearStory';

const months = (m: Record<number, number>) => Array.from({ length: 12 }, (_, i) => m[i] ?? 0);
const book = { title: 'Red Rising', author: 'Pierce Brown' };

describe('the year in words', () => {
  test('best month is the most pages, later month on a tie, none when empty', () => {
    expect(bestMonth(months({ 9: 35, 11: 40 }))).toEqual({ index: 11, name: 'December', pages: 40 });
    expect(bestMonth(months({ 2: 20, 5: 20 }))?.index).toBe(5);
    expect(bestMonth(months({}))).toBeNull();
  });

  test('shares never claim all or nothing unless it is', () => {
    expect(share(75, 75)).toBe(100);
    expect(share(299, 300)).toBe(99);
    expect(share(1, 1000)).toBe(1);
    expect(share(0, 10)).toBe(0);
    expect(share(5, 0)).toBe(0);
  });

  test('a one-book year drops the author line and names its month', () => {
    const s = yearStory({ months: months({ 9: 35, 11: 40 }), pages: 75, nights: 4, topBook: [book, 75], topAuthor: ['Pierce Brown', 75] });
    expect(s.monthLine).toBe('December was your biggest month, with 40 pages.');
    expect(s.book).toEqual({ title: 'Red Rising', pages: 75, share: 100 });
    expect(s.author).toBeNull();
    expect(s.perNight).toBe(19);
  });

  test('an author across books keeps their line', () => {
    const s = yearStory({ months: months({ 0: 100 }), pages: 100, nights: 2, topBook: [book, 60], topAuthor: ['Pierce Brown', 90] });
    expect(s.author).toEqual({ name: 'Pierce Brown', pages: 90, share: 90 });
    expect(s.monthLine).toBe('All of it in January.');
  });

  test('an empty year says nothing', () => {
    expect(yearStory({ months: months({}), pages: 0, nights: 0, topBook: null, topAuthor: null })).toMatchObject({ month: null, monthLine: null, book: null, author: null, perNight: 0 });
  });
});
