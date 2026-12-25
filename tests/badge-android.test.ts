// The badge sheet's words must not depend on an entrance animation on Android: inside a sheet it
// sometimes never runs there, and what it takes to earn the badge stays out of sight.
import { afterEach, describe, expect, jest, test } from '@jest/globals';
import type { ReactElement, ReactNode } from 'react';

type El = ReactElement<Record<string, unknown>>;

const mockChain: object = new Proxy({}, { get: () => () => mockChain });
let mockOS = 'ios';
// The Node preset compiles `Platform` from react-native to react-native-web's own module.
jest.mock('react-native-web/dist/exports/Platform', () => ({ __esModule: true, default: { get OS() { return mockOS; } } }));
jest.mock('react-native-reanimated', () => ({ __esModule: true, default: { View: function AnimatedView() { return null; } }, ReduceMotion: {}, FadeInDown: mockChain, ZoomIn: mockChain }));
jest.mock('expo-router', () => ({ useLocalSearchParams: () => ({ id: 'finished-1' }), useRouter: () => ({}) }));
jest.mock('../components/BadgePage', () => ({ BadgePage: () => null }));
jest.mock('../components/controls', () => ({ Button: () => null }));
jest.mock('../components/Cover', () => ({ Cover: () => null }));
jest.mock('../components/Icon', () => ({ Icon: () => null }));
jest.mock('../components/Ladder', () => ({ Ladder: () => null }));
jest.mock('../components/layout', () => ({ Panel: () => null, Sheet: () => null }));
jest.mock('../components/Press', () => ({ Press: () => null }));
jest.mock('../components/Text', () => ({ Text: () => null }));
jest.mock('../hooks', () => ({ useToday: () => '2026-12-25' }));
jest.mock('../lib/store', () => ({ useLib: () => ({ books: [] }) }));
jest.mock('../lib/trends', () => ({ earned: () => [] }));
jest.mock('../lib/badges', () => ({
  MARKS: { finished: [1, 5] },
  badgeFace: () => ({ figure: '1' }),
  badgeName: () => 'First book finished',
  badgeStory: () => null,
  badgeTile: () => ({ kind: 'finished', value: 1, name: 'First book finished', earned: null, bookId: null, global: true, needs: 'Finish a book.', progress: { pct: 0, left: '1 to go', of: '0 of 1' } }),
}));
jest.mock('../theme', () => ({ space: {}, useColors: () => ({}) }));

function elements(node: ReactNode): El[] {
  if (Array.isArray(node)) return node.flatMap(elements);
  if (!node || typeof node !== 'object' || !('props' in node)) return [];
  const el = node as El;
  return [el, ...elements(el.props.children as ReactNode)];
}

/** The sheet's animated blocks, drawn as on the given platform. */
function blocks(os: 'android' | 'ios'): El[] {
  let out: El[] = [];
  mockOS = os;
  jest.isolateModules(() => {
    const Animated = (require('react-native-reanimated') as { default: { View: unknown } }).default;
    const Badge = (require('../screens/Badge') as { default: () => ReactNode }).default;
    out = elements(Badge()).filter((e) => e.type === Animated.View);
  });
  return out;
}

describe('badge sheet entrance', () => {
  afterEach(() => {
    jest.resetModules();
  });

  test('on Android every block simply appears', () => {
    const all = blocks('android');
    expect(all).toHaveLength(3);
    expect(all.filter((e) => e.props.entering !== undefined)).toHaveLength(0);
  });

  test('on iOS every block still animates in', () => {
    const all = blocks('ios');
    expect(all).toHaveLength(3);
    expect(all.every((e) => e.props.entering)).toBe(true);
  });
});
