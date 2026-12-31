// Draws function components without a renderer: each component's useState and useRef live in slots
// kept by its place in the tree, so a test can press something and draw again.
import type { ReactElement, ReactNode } from 'react';

export type El = ReactElement<Record<string, any>>;

const slots = new Map<string, unknown[]>();
let at = '';
let n = 0;
const slot = <T>(first: () => T): { list: unknown[]; i: number } => {
  const list = slots.get(at) ?? [];
  slots.set(at, list);
  const i = n++;
  if (!(i in list)) list[i] = first();
  return { list, i };
};

/** Stands in for React's hooks: jest.mock('react', () => ({ ...jest.requireActual('react'), ...hooks })). */
export const hooks = {
  useState: (first: unknown) => {
    const { list, i } = slot(() => (typeof first === 'function' ? first() : first));
    return [list[i], (v: unknown) => { list[i] = v; }];
  },
  useRef: (first: unknown) => {
    const { list, i } = slot(() => ({ current: first }));
    return list[i];
  },
  useEffect: () => {},
  /** What the nearest provider passes down, as `draw` sets it; the default outside one. */
  useContext: (context: { _currentValue: unknown }) => context._currentValue,
};

/** Start over. Given a component's name, only what is kept inside it goes, as when React unmounts it. */
export const forget = (inside = '') => {
  for (const place of [...slots.keys()]) if (place.includes(inside)) slots.delete(place);
};

/** Every element drawn, outermost first, with function components opened up. `onRef` gives each ref its view. */
export function draw(node: ReactNode, onRef: (ref: { current: unknown }) => void = () => {}, path = 'top'): El[] {
  if (Array.isArray(node)) return node.flatMap((x, i) => draw(x, onRef, `${path}/${(x as El | null)?.key ?? i}`));
  if (!node || typeof node !== 'object' || !('props' in node)) return [];
  const el = node as El;
  if (el.props.ref) onRef(el.props.ref);
  let inside = el.props.children as ReactNode;
  if (typeof el.type === 'function') {
    at = `${path}:${el.type.name}`;
    n = 0;
    inside = (el.type as (p: unknown) => ReactNode)(el.props);
  }
  return [el, ...draw(inside, onRef, `${path}/${typeof el.type === 'function' ? el.type.name : 'v'}`)];
}
