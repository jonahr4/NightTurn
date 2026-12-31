// Writing a note or quote: which it is, the words, and the page. The same on its own sheet and while
// editing a session. The box for the words is the full width of the page, and with `fill` it takes
// all the height the sheet has left.
import { Field, Segments } from './controls';
import type { NoteKind } from '../lib/types';
import { space } from '../theme';

export type NoteValue = { kind: NoteKind; text: string; page: string };

export function NoteFields({ value, onChange, autoFocus, fill }: { value: NoteValue; onChange: (v: NoteValue) => void; autoFocus?: boolean; fill?: boolean }) {
  return (
    <>
      <Segments label="Kind" options={[['note', 'Note'], ['quote', 'Quote']]} value={value.kind} onChange={(kind) => onChange({ ...value, kind })} />
      <Field label="Text" labelHidden value={value.text} onChangeText={(text) => onChange({ ...value, text })} multiline fill={fill} autoFocus={autoFocus} maxLength={4000} placeholder="A line worth keeping, or what you thought" style={{ minHeight: 176, paddingHorizontal: space.lg, paddingTop: space.lg, paddingBottom: space.lg }} />
      <Field label="Page (optional)" value={value.page} onChangeText={(page) => onChange({ ...value, page })} keyboardType="number-pad" />
    </>
  );
}
