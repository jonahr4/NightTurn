// The finish date is changed on Edit details. The field is there whenever the book has a finish
// date to show, and Save writes the new one without touching the shelf or the bookmark.
import { beforeEach, describe, expect, jest, test } from '@jest/globals';
import type { ReactElement, ReactNode } from 'react';
import type { Book } from '../lib/types';

type El = ReactElement<Record<string, any>>;

// There is no renderer in this project, so state is kept here from one draw to the next.
const mockHooks = { at: 0, slots: [] as any[] };
jest.mock('react', () => ({
  ...(jest.requireActual('react') as object),
  useState: (initial: unknown) => {
    const i = mockHooks.at++;
    if (!(i in mockHooks.slots)) mockHooks.slots[i] = initial;
    return [mockHooks.slots[i], (v: unknown) => (mockHooks.slots[i] = v)];
  },
}));

let mockBook: Book;
const mockUpdate = jest.fn();
jest.mock('expo-router', () => ({ useLocalSearchParams: () => ({ id: 'b1' }) }));
jest.mock('../components/BookActions', () => ({ confirmRemove: () => {}, useTimed: () => false }));
jest.mock('../components/controls', () => ({ Button: () => null, Field: () => null }));
jest.mock('../components/DateField', () => ({ DateField: function DateField() { return null; } }));
jest.mock('../components/forms', () => ({ PageField: () => null, pageValue: String, readPage: Number, readWhole: Number }));
jest.mock('../components/layout', () => ({ Sheet: () => null }));
jest.mock('../components/Text', () => ({ Text: () => null }));
jest.mock('../hooks', () => ({ useClose: () => () => {}, useAttempt: () => ({ error: '', attempt: (run: () => void) => run() }) }));
jest.mock('../lib/db/write', () => ({ updateBook: (...args: unknown[]) => mockUpdate(...args) }));
jest.mock('../lib/haptics', () => ({ haptic: { tap: () => {} } }));
jest.mock('../lib/store', () => ({ act: (run: (db: unknown) => void) => run({}), useBook: () => mockBook, useLib: () => ({ sessions: [] }) }));
jest.mock('../theme', () => ({ space: {} }));
/* eslint-disable import/first */
import { DateField } from '../components/DateField';
import EditBook from '../screens/EditBook';
/* eslint-enable import/first */

function elements(node: ReactNode): El[] {
  if (Array.isArray(node)) return node.flatMap(elements);
  if (!node || typeof node !== 'object' || !('props' in node)) return [];
  const el = node as El;
  return [el, ...elements(el.props.children), ...elements(el.props.footer)];
}

function draw() {
  mockHooks.at = 0;
  const form = EditBook() as El;
  const all = elements((form.type as (props: object) => ReactNode)(form.props));
  return { date: all.find((e) => e.type === (DateField as unknown)), save: all.find((e) => e.props.title === 'Save changes')!.props.onPress as () => void };
}

const open = (patch: Partial<Book>) => {
  mockBook = { id: 'b1', title: 'Dune', author: 'Frank Herbert', total_pages: 688, current_page: 688, shelf: 'read', rating: 0, cover: '', target_date: '', added: '2026-01-01', finished: '2026-12-20', ...patch };
  return draw();
};
const saved = () => mockUpdate.mock.calls[0][2] as Record<string, unknown>;

beforeEach(() => {
  mockHooks.slots = [];
  mockUpdate.mockClear();
});

describe('the finish date on Edit details', () => {
  test.each(['read', 'current', 'want'] as const)('a book with a finish date on the %s shelf: the date can be changed and is saved', (shelf) => {
    const { date } = open({ shelf });
    expect(date?.props).toMatchObject({ label: 'Finished on', value: '2026-12-20' });
    date!.props.onChange('2026-12-14');
    draw().save();
    expect(saved().finished).toBe('2026-12-14');
    expect(saved()).not.toHaveProperty('shelf');
  });

  test('a Read book with no date recorded says so, and saves nothing until one is picked', () => {
    const { date, save } = open({ finished: '' });
    expect(date?.props.label).toBe('Finished on (not recorded)');
    save();
    expect(saved()).not.toHaveProperty('finished');
  });

  test.each(['current', 'want'] as const)('a book on the %s shelf with no finish date has no field', (shelf) => {
    const { date, save } = open({ shelf, finished: '' });
    expect(date).toBeUndefined();
    save();
    expect(saved()).not.toHaveProperty('finished');
  });
});
