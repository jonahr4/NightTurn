// The session view: only the record until Edit is pressed, then laps, pages and notes as fields with
// one Save, and the badges the session earned. Drawn against the real database.
import { beforeEach, describe, expect, jest, test } from '@jest/globals';
import { createElement } from 'react';

const mockState: { db: import('../lib/db/driver').Db | null } = { db: null };
const mockRouter = { push: jest.fn(), back: jest.fn(), replace: jest.fn(), canGoBack: () => true };
let mockId = 's3';
jest.mock('react', () => ({ ...(jest.requireActual('react') as object), ...jest.requireActual<typeof import('./helpers/draw')>('./helpers/draw').hooks }));
jest.mock('expo-router', () => ({ useRouter: () => mockRouter, useLocalSearchParams: () => ({ id: mockId }), Stack: { Screen: 'StackScreen' } }));
jest.mock('../components/Badges', () => ({ BadgeCell: 'BadgeCell', cellOfEarned: (b: { id: string; text: string }) => ({ id: b.id, a11y: b.text, caption: 'a date' }) }));
jest.mock('../components/controls', () => ({ Button: 'Button', Field: 'Field', IconButton: 'IconButton', Segments: 'Segments' }));
jest.mock('../components/DurationField', () => ({ DurationField: 'DurationField' }));
jest.mock('../components/Menu', () => ({ MenuPicker: 'MenuPicker' }));
jest.mock('../components/layout', () => ({
  Figures: 'Figures',
  Section: 'Section',
  Row: 'Row',
  Sheet: ({ leading, footer, children }: { leading?: unknown; footer?: unknown; children?: unknown }) => [leading, children, footer],
}));
jest.mock('../components/Text', () => ({ Text: 'Text' }));
jest.mock('../lib/haptics', () => ({ haptic: { tap: () => {} } }));
jest.mock('../lib/confirm', () => ({ confirmDestructive: jest.fn() }));
jest.mock('../theme', () => ({ TARGET: 44, radius: {}, space: {}, useColors: () => ({}) }));
jest.mock('../lib/store', () => {
  const { readLibrary } = jest.requireActual<typeof import('../lib/db/read')>('../lib/db/read');
  return { act: (change: (db: unknown) => unknown) => change(mockState.db), useLib: () => readLibrary(mockState.db!) };
});
/* eslint-disable import/first */
import { badgesOnSession } from '../lib/badges';
import { readLibrary } from '../lib/db/read';
import * as W from '../lib/db/write';
import { addLap, draftOf, readDraft, removeLap } from '../lib/sessionEdit';
import SessionScreen from '../screens/Session';
import { draw, forget } from './helpers/draw';
import { memoryDb } from './sqlite';
/* eslint-enable import/first */

const db = () => mockState.db!;
const lib = () => readLibrary(db());
const session = (id = mockId) => lib().sessions.find((s) => s.id === id)!;
const view = () => draw(createElement(SessionScreen));
const words = () => view().filter((e) => e.type === 'Text').map((e) => [e.props.children].flat(9).join('')).join(' | ');
const named = (type: string) => view().filter((e) => e.type === type).map((e) => (e.props.title ?? e.props.label) as string);
const press = (title: string) => {
  const hit = view().find((e) => (e.type === 'Button' || e.type === 'IconButton') && (e.props.title ?? e.props.label) === title);
  if (!hit) throw new Error(`No "${title}" in ${[...named('Button'), ...named('IconButton')]}`);
  hit.props.onPress();
  // The form leaves the screen when it is done, and what was typed goes with it.
  if (!view().some((e) => typeof e.type === 'function' && e.type.name === 'EditSession')) forget('EditSession');
};
const type = (label: string, text: string, nth = 0) => view().filter((e) => e.type === 'Field' && e.props.label === label)[nth].props.onChangeText(text);
const figures = () => Object.fromEntries(view().find((e) => e.type === 'Figures')!.props.items.map((i: { label: string; value: string }) => [i.label, i.value]));
const badges = () => view().filter((e) => e.type === 'BadgeCell').map((e) => e.props.cell.id);

const log = (id: string, day: number, start: number, end: number, seconds: number | null, splits?: { pages: number; seconds: number }[]) =>
  W.logSession(db(), { id, book_id: 'b', at: `2026-12-0${day}T20:00:00.000Z`, date: `2026-12-0${day}`, start_page: start, end_page: end, seconds, splits: splits ?? null });

beforeEach(() => {
  mockState.db = memoryDb();
  forget();
  mockId = 's3';
  W.addBook(db(), { id: 'b', title: 'Middlemarch', author: 'George Eliot', shelf: 'current', total_pages: 200 });
  log('s1', 1, 0, 10, 700);
  log('s2', 5, 10, 22, 840);
  log('s3', 7, 22, 52, 1501, [{ pages: 10, seconds: 500.4 }, { pages: 10, seconds: 499.8 }, { pages: 10, seconds: 500.6 }]);
});

describe('reading', () => {
  test('shows the record, with Edit as the only sign that it can change', () => {
    expect(figures()).toEqual({ Pages: '30', Time: '25:01', 'Seconds a page': '50.0' });
    expect(view().find((e) => e.type === 'Figures')!.props.center).toBe(true);
    expect(words()).toContain('Page 22 to 52');
    expect(words()).toContain('Lap 3 | 10 pages | 8:20');
    expect(named('IconButton')).toEqual(['Edit session']);
    for (const kind of ['Button', 'Field', 'Segments', 'DurationField']) expect(named(kind)).toEqual([]);
  });

  test('a note is there to read, not to press; without one nothing mentions notes', () => {
    expect(words().toLowerCase()).not.toContain('note');
    W.addNote(db(), { id: 'n1', book_id: 'b', session_id: 's3', kind: 'note', text: 'Dorothea', page: 50, at: '2026-12-07T21:00:00.000Z', date: '2026-12-07' });
    expect(words()).toContain('Dorothea');
    expect(view().some((e) => e.type === 'Row')).toBe(false);
  });

  test('no laps: the figures and nothing in their place', () => {
    mockId = 's2';
    expect(figures().Pages).toBe('12');
    expect(words()).not.toContain('Lap');
  });
});

describe('badges', () => {
  test('the ones this session earned, and only those', () => {
    // 52 pages passes 50; 25 minutes is under the half hour; 30 pages at once; 50s a page against 70.
    expect(badges().sort()).toEqual(['haul-25', 'pages-50', 'quick-10', 'quick-20']);
    expect(words()).toContain('4 badges earned');
  });

  test('none earned: nothing about badges', () => {
    mockId = 's2';
    expect(badges()).toEqual([]);
    expect(words().toLowerCase()).not.toContain('badge');
  });

  test('finishing a book goes to the session that read its last page, not another that night', () => {
    log('s4', 8, 52, 60, 400);
    W.logSession(db(), { id: 's5', book_id: 'b', at: '2026-12-08T23:00:00.000Z', date: '2026-12-08', start_page: 60, end_page: 200, seconds: 7000, splits: null });
    const ids = (id: string) => badgesOnSession(lib(), id).map((b) => b.id);
    expect(ids('s5')).toEqual(expect.arrayContaining(['finished-b', 'books-1']));
    expect(ids('s4')).not.toContain('finished-b');
    expect(ids('s3')).not.toContain('books-1');
    expect(ids('gone')).toEqual([]);
  });
});

describe('editing', () => {
  test('one press turns laps and note into fields; Cancel puts everything back', () => {
    press('Edit session');
    expect(named('Field')).toEqual(['Lap 1 pages', 'Lap 1 time', 'Lap 2 pages', 'Lap 2 time', 'Lap 3 pages', 'Lap 3 time', 'From']);
    expect(named('Button')).toEqual(['Cancel', 'Add a lap', 'Add a note', 'Delete session', 'Save session']);
    expect(view().find((e) => e.type === 'StackScreen')!.props.options).toEqual({ gestureEnabled: false });
    const before = lib();
    type('Lap 1 pages', '99');
    press('Cancel');
    expect(lib()).toEqual(before);
    expect(named('Field')).toEqual([]);
    press('Edit session');
    expect(view().find((e) => e.props.label === 'Lap 1 pages')!.props.value).toBe('10');
  });

  test('a corrected lap carries into the totals, the last page and the bookmark', () => {
    press('Edit session');
    type('Lap 2 pages', '12');
    type('Lap 2 time', '10:00');
    expect(figures()).toMatchObject({ Pages: '32', Time: '26:41' });
    expect(words()).toContain('With these laps, it ends on page 54.');
    press('Save session');
    expect(named('Field')).toEqual([]);
    expect(session()).toMatchObject({ pages: 32, end_page: 54, seconds: 1601 });
    expect(session().splits).toEqual([{ pages: 10, seconds: 500.4 }, { pages: 12, seconds: 600 }, { pages: 10, seconds: 500.6 }]);
    expect(lib().books[0].current_page).toBe(54);
  });

  test('laps can be added and removed', () => {
    press('Edit session');
    press('Remove lap 1');
    press('Add a lap');
    type('Lap 3 pages', '5');
    type('Lap 3 time', '4:00');
    press('Save session');
    expect(session().splits).toEqual([{ pages: 10, seconds: 499.8 }, { pages: 10, seconds: 500.6 }, { pages: 5, seconds: 240 }]);
    expect(session()).toMatchObject({ pages: 25, end_page: 47, seconds: 1240 });
  });

  test('a lap that cannot be read is named, and nothing is saved', () => {
    const before = lib();
    press('Edit session');
    press('Add a lap');
    press('Add a note');
    type('Text', 'Kept only with the rest');
    press('Save session');
    expect(words()).toContain('Lap 4: enter how many pages, 1 or more.');
    type('Lap 4 pages', '900');
    type('Lap 4 time', '5:00');
    press('Save session');
    expect(words()).toContain('This book ends at page 200.');
    expect(lib()).toEqual(before);
  });

  test('no laps: pages and time are fields, and the first lap added stands for the whole session', () => {
    mockId = 's2';
    press('Edit session');
    expect(named('Field')).toEqual(['From', 'To']);
    expect(named('DurationField')).toEqual(['Time']);
    press('Add a lap');
    expect(figures()).toMatchObject({ Pages: '12', Time: '14:00' });
    press('Save session');
    expect(session()).toMatchObject({ pages: 12, seconds: 840, splits: [{ pages: 12, seconds: 840 }] });
  });

  test('a note is added, changed and removed with the same Save; one left empty is not kept', () => {
    press('Edit session');
    press('Add a note');
    type('Text', 'Casaubon');
    press('Add another note');
    press('Save session');
    expect(lib().notes).toMatchObject([{ text: 'Casaubon', session_id: 's3', page: 52, kind: 'note' }]);
    press('Edit session');
    type('Text', 'Ladislaw');
    press('Save session');
    expect(lib().notes).toMatchObject([{ text: 'Ladislaw' }]);
    press('Edit session');
    press('Remove this note');
    expect(lib().notes).toHaveLength(1);
    press('Save session');
    expect(lib().notes).toEqual([]);
    expect(session().splits).toHaveLength(3);
  });
});

describe('the draft', () => {
  test('untouched, it saves nothing, even for an imported session with no page numbers', () => {
    const s = { ...session(), start_page: null, end_page: null, splits: undefined };
    expect(readDraft(draftOf(s), s, 200)).toBeNull();
    expect(readDraft(draftOf(session()), session(), 200)).toBeNull();
  });
  test('taking away the only lap keeps the pages and time', () => {
    const s = session('s2');
    const one = addLap(draftOf(s), s, 200);
    const none = removeLap(one, one.laps[0].key, s, 200);
    expect(none).toMatchObject({ laps: [], to: { text: '22' }, seconds: 840 });
  });
  test('laps that do not add up are refused, and nothing changes', () => {
    const before = lib();
    expect(() => W.editSession(db(), 's3', { start_page: 22, end_page: 52, seconds: 1501, splits: [{ pages: 5, seconds: 1501 }] })).toThrow('The laps do not add up to the session.');
    expect(lib()).toEqual(before);
  });
});
