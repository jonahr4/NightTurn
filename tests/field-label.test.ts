// Discover's search field draws no label above it, so it sits level with the search in Books. A
// screen reader must still get the label, and every other field must still show its own.
import { describe, expect, jest, test } from '@jest/globals';
import type { ReactElement, ReactNode } from 'react';

type El = ReactElement<Record<string, unknown>>;

jest.mock('@react-native-segmented-control/segmented-control', () => ({ __esModule: true, default: () => null }));
jest.mock('../components/glass', () => ({ GLASS: false }));
jest.mock('../components/Icon', () => ({ Icon: () => null }));
jest.mock('../components/Press', () => ({ Press: () => null }));
jest.mock('../components/Text', () => ({ Text: () => null }));
jest.mock('../lib/haptics', () => ({ haptic: {} }));
jest.mock('../theme', () => ({ space: {}, radius: {}, type: {}, useColors: () => ({}), useFaces: () => ({}), useLight: () => true }));

import { TextInput } from 'react-native';
import { Field } from '../components/controls';
import { Text } from '../components/Text';

function elements(node: ReactNode): El[] {
  if (Array.isArray(node)) return node.flatMap(elements);
  if (!node || typeof node !== 'object' || !('props' in node)) return [];
  const el = node as El;
  return [el, ...elements(el.props.children as ReactNode)];
}

const draw = (props: object) => elements((Field as unknown as { render: (p: object, ref: null) => ReactNode }).render({ label: 'Search Open Library', ...props }, null));
const words = (all: El[]) => all.filter((e) => e.type === Text).map((e) => e.props.children);
const spoken = (all: El[]) => all.filter((e) => e.type === TextInput).map((e) => e.props.accessibilityLabel);

describe('a field label', () => {
  test('is shown above the input and read out', () => {
    const all = draw({});
    expect(words(all)).toEqual(['Search Open Library']);
    expect(spoken(all)).toEqual(['Search Open Library']);
  });

  test('when hidden, is not drawn but is still read out', () => {
    const all = draw({ labelHidden: true });
    expect(words(all)).toEqual([]);
    expect(spoken(all)).toEqual(['Search Open Library']);
  });
});
