// Your data: what an import or export says shows right under the row that was pressed. It used to
// come after the whole list, so on a small screen an import finished with nothing to see.
import { beforeEach, describe, expect, jest, test } from '@jest/globals';
import type { ReactElement, ReactNode } from 'react';

type El = ReactElement<Record<string, unknown>>;

let mockNotice: unknown = null;
const mockPick = jest.fn<() => Promise<string | null>>();
const mockShare = jest.fn<() => Promise<void>>();

// The screen keeps one piece of state, the notice, so the test holds it and draws again.
jest.mock('react', () => ({ ...(jest.requireActual('react') as object), useState: () => [mockNotice, (v: unknown) => { mockNotice = v; }] }));
jest.mock('expo-web-browser', () => ({ openBrowserAsync: jest.fn() }));
jest.mock('../components/layout', () => ({ Row: function Row() { return null; }, Screen: () => null, Section: () => null }));
jest.mock('../components/Icon', () => ({ Icon: () => null }));
jest.mock('../components/Overlaps', () => ({ Overlaps: () => null }));
jest.mock('../components/Text', () => ({ Text: function Text() { return null; } }));
jest.mock('../lib/backup', () => ({ backupLine: () => '', backupStatus: () => ({}) }));
jest.mock('../lib/backupFile', () => ({ backUpNow: () => mockShare() }));
jest.mock('../lib/covers', () => ({ saveCoverData: () => null }));
jest.mock('../lib/db/import', () => ({ importLibrary: () => ({ books: 1, sessions: 1, notes: 1, skipped: 0 }), importGoodreads: () => ({ books: 2, notes: 0 }) }));
jest.mock('../lib/files', () => ({ pickText: () => mockPick(), shareText: () => mockShare() }));
jest.mock('../lib/haptics', () => ({ haptic: { record: () => {} } }));
jest.mock('../lib/library', () => ({ enrich: () => {} }));
jest.mock('../lib/sync/overlaps', () => ({ openOverlaps: () => [] }));
jest.mock('../lib/syncStatus', () => ({ libraryPlace: () => 'device', syncView: () => ({}) }));
jest.mock('../lib/store', () => ({ act: (run: (db: unknown) => unknown) => run({}), useLib: () => ({ sessions: [], settings: {} }), useStore: () => null }));
jest.mock('../theme', () => ({ useColors: () => ({}) }));
/* eslint-disable import/first */
import { Row } from '../components/layout';
import { Text } from '../components/Text';
import SettingsData from '../screens/SettingsData';
/* eslint-enable import/first */

/** The rows and texts of the screen from top to bottom; a row's own words are left out. */
function lines(node: ReactNode): El[] {
  if (Array.isArray(node)) return node.flatMap(lines);
  if (!node || typeof node !== 'object' || !('props' in node)) return [];
  const el = node as El;
  if (el.type === Row || el.type === Text) return [el];
  return lines(el.props.children as ReactNode);
}

const draw = () => lines(SettingsData());
const row = (label: string) => draw().find((e) => e.props.label === label)!;
/** What stands right under a row. */
const under = (label: string) => {
  const all = draw();
  return all[all.findIndex((e) => e.props.label === label) + 1];
};

describe('Your data notice', () => {
  beforeEach(() => {
    mockNotice = null;
    mockPick.mockReset();
    mockShare.mockReset();
  });

  test.each([
    ['Import a backup', '{}', 'Added 1 book, 1 session and 1 note.'],
    ['Import from Goodreads', 'csv', 'Imported 2 books.'],
  ])('%s says what came in right under its row', async (label, file, said) => {
    mockPick.mockResolvedValue(file);
    await (row(label).props.onPress as () => Promise<void>)();
    expect(under(label).props).toMatchObject({ children: said, color: 'good' });
    expect(draw().filter((e) => e.props.children === said)).toHaveLength(1);
  });

  test('a file that cannot be read says so in the same place', async () => {
    mockPick.mockResolvedValue('not json');
    await (row('Import a backup').props.onPress as () => Promise<void>)();
    expect(under('Import a backup').props).toMatchObject({ children: "That file isn't readable JSON.", color: 'bad' });
  });

  test.each(['Everything', 'Sessions', 'Library', 'Notes and quotes'])('a failed export of %s says why under its row', async (label) => {
    mockShare.mockRejectedValue(new Error('No room left.'));
    // The spreadsheets read the store before sharing; what they hold does not matter here.
    const store = jest.requireMock('../lib/store') as { useStore: { getState?: () => unknown } };
    store.useStore.getState = () => ({ lib: { books: [], sessions: [], notes: [], settings: {} } });
    await (row(label).props.onPress as () => Promise<void>)();
    expect(under(label).props).toMatchObject({ children: 'No room left.', color: 'bad' });
  });

  test('closing the file picker leaves nothing behind', async () => {
    mockPick.mockResolvedValue(null);
    await (row('Import a backup').props.onPress as () => Promise<void>)();
    expect(mockNotice).toBeNull();
  });
});
