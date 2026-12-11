// The native segmented control fills a square layer behind its own rounded shape when given
// a background colour, so a box showed at its corners. It is clipped to its real corner radius,
// which depends on the iOS version: a rounded rectangle before iOS 26, a capsule from 26 on.
import { describe, expect, test } from '@jest/globals';
import { segmentRadius } from '../lib/platform';

describe('segmentRadius', () => {
  test('happy path: iOS 26 and later draw a capsule, half the control height', () => {
    expect(segmentRadius('ios', '26.1', 44)).toBe(22);
    expect(segmentRadius('ios', '27.0', 44)).toBe(22);
  });
  test('iOS 13 to 18 draw a rounded rectangle with a 9 point radius', () => {
    expect(segmentRadius('ios', '18.5', 44)).toBe(9);
    expect(segmentRadius('ios', '16.4', 44)).toBe(9);
  });
  test('a numeric version works too', () => {
    expect(segmentRadius('ios', 26, 44)).toBe(22);
    expect(segmentRadius('ios', 17, 44)).toBe(9);
  });
  test('an unreadable version falls back to the rounded rectangle', () => {
    expect(segmentRadius('ios', '', 44)).toBe(9);
    expect(segmentRadius('ios', 'beta', 44)).toBe(9);
  });
  test('web and Android use the JavaScript control, which is already 9 points round', () => {
    expect(segmentRadius('web', '', 44)).toBe(9);
    expect(segmentRadius('android', 34, 44)).toBe(9);
  });
  test('the capsule follows the height it is given', () => {
    expect(segmentRadius('ios', '26.0', 56)).toBe(28);
  });
});
