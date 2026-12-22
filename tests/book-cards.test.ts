// Tonight's swipeable book cards: which card a scroll offset lands on.
import { describe, expect, jest, test } from '@jest/globals';

jest.mock('../lib/haptics', () => ({ haptic: {} }));
jest.mock('../theme', () => ({ space: { sm: 8, md: 12, side: 20 }, useColors: () => ({}) }));
jest.mock('../components/Press', () => ({ Press: () => null }));
// eslint-disable-next-line import/first
import { cardAt } from '../components/BookCards';

describe('cardAt', () => {
  test('rounds to the nearest card and stays within the list', () => {
    expect(cardAt(0, 300, 3)).toBe(0);
    expect(cardAt(140, 300, 3)).toBe(0);
    expect(cardAt(160, 300, 3)).toBe(1);
    expect(cardAt(900, 300, 3)).toBe(2);
    expect(cardAt(-40, 300, 3)).toBe(0);
    expect(cardAt(100, 0, 3)).toBe(0);
  });
});
