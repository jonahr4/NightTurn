// Every note, quote and History session has the accent rule on its left, so list items read as separate blocks.
import { describe, expect, jest, test } from '@jest/globals';
import type { ReactElement, ReactNode } from 'react';
import type { Note, Session } from '../lib/types';

jest.mock('@shopify/flash-list', () => ({ FlashList: () => null }));
jest.mock('expo-router', () => ({ useRouter: () => ({}) }));
jest.mock('react-native-reanimated', () => ({ __esModule: true, default: { View: () => null }, ReduceMotion: {}, ZoomIn: {} }));
jest.mock('../components/Cover', () => ({ Cover: () => null }));
jest.mock('../components/controls', () => ({ Button: () => null, Field: () => null, IconButton: () => null, Segments: () => null }));
jest.mock('../components/layout', () => ({ Empty: () => null, Panel: () => null, Row: () => null }));
jest.mock('../components/Masthead', () => ({ PageTitle: () => null, TopBar: () => null }));
jest.mock('../components/Text', () => ({ Text: () => null }));
jest.mock('../components/ThumbBar', () => ({ ThumbBar: () => null, useThumbRoom: () => 0 }));
jest.mock('../lib/store', () => ({ useLib: () => ({}) }));
jest.mock('../theme', () => ({ space: { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, side: 20 }, useColors: () => ({ accent: '#f60' }) }));
/* eslint-disable import/first */
import { NoteRow, NoteStill } from '../components/NoteRow';
import { SessionRow } from '../screens/History';
/* eslint-enable import/first */

type El = ReactElement<{ style?: object; children?: ReactNode; leading?: ReactNode }>;
/** Call a memo component's function to get the tree it returns, without a renderer. */
const draw = (C: unknown, props: object) => (C as { type: (p: object) => El }).type(props);
const styleOf = (el: ReactNode) => Object.assign({}, ...[(el as El).props.style].flat()) as object;

const RULE = { borderLeftWidth: 2, borderColor: '#f60', paddingLeft: 12 };
const note = (kind: Note['kind']) => ({ id: 'n1', book_id: 'b1', kind, text: 'A line', page: 12, at: '', date: '2026-12-05' }) as Note;
const session = { id: 's1', book_id: 'b1', date: '2026-12-05', at: '', start_page: 100, end_page: 120, pages: 20, seconds: 1500, pace: 75 } as Session;

describe('left rule', () => {
  test.each(['note', 'quote'] as const)('a %s has it', (kind) => {
    // To press (a list) and only to read (a session): both draw the same body.
    for (const outer of [draw(NoteRow, { note: note(kind) }), NoteStill({ note: note(kind) }) as El]) {
      const body = outer.props.children as El;
      expect(styleOf((body.type as (p: object) => El)(body.props))).toEqual(RULE);
    }
  });

  test('a session has the same one, the full height of its row', () => {
    const row = draw(SessionRow, { session, hasNote: false, average: null, onPress: () => {} });
    expect(styleOf(row.props.leading)).toMatchObject({ ...RULE, alignSelf: 'stretch' });
  });
});
