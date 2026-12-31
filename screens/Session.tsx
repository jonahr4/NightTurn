import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { BadgeCell, cellOfEarned } from '../components/Badges';
import { Button, Field, IconButton } from '../components/controls';
import { DurationField } from '../components/DurationField';
import { PageField, readWhole } from '../components/forms';
import { Figures, Section, Sheet } from '../components/layout';
import { NoteFields } from '../components/NoteFields';
import { NoteStill } from '../components/NoteRow';
import { Text } from '../components/Text';
import { useAttempt, useClose } from '../hooks';
import { badgesOnSession } from '../lib/badges';
import { confirmDestructive } from '../lib/confirm';
import { dayOf, longDate, timeOfClock } from '../lib/dates';
import { transaction } from '../lib/db/driver';
import { addNote, deleteNote, deleteSession, editNote, editSession } from '../lib/db/write';
import { clock, paceText, paceWithUnit, plural } from '../lib/format';
import { haptic } from '../lib/haptics';
import { outliers } from '../lib/outliers';
import { addLap, draftEnd, draftFigures, draftOf, newNote, noteChanges, noteDraftOf, readDraft, removeLap, type LapDraft, type NoteDraft } from '../lib/sessionEdit';
import { act, useLib } from '../lib/store';
import type { Book, Note, Session } from '../lib/types';
import { space, TARGET, useColors } from '../theme';

export default function SessionScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const lib = useLib();
  const session = lib.sessions.find((s) => s.id === id);
  const book = lib.books.find((b) => b.id === session?.book_id);
  return session && book ? <Detail key={session.id} session={session} book={book} /> : <Sheet title="Session removed" />;
}

type Props = { session: Session; book: Book; notes: Note[] };

/** Reading and editing are two faces of one sheet. Everything that changes the session is in the second. */
function Detail({ session, book }: { session: Session; book: Book }) {
  const [editing, setEditing] = useState(false);
  const notes = useLib().notes.filter((n) => n.session_id === session.id);
  return (
    <>
      {/* While editing, a pull down must not throw the changes away: Cancel and Save are the ways out. */}
      <Stack.Screen options={{ gestureEnabled: !editing }} />
      {editing ? <EditSession session={session} book={book} notes={notes} onDone={() => setEditing(false)} /> : <ReadSession session={session} book={book} notes={notes} onEdit={() => setEditing(true)} />}
    </>
  );
}

const figures = (pages: number | null, seconds: number | null) => [
  { label: 'Pages', value: pages ? String(pages) : '-' },
  { label: 'Time', value: seconds ? clock(seconds) : '-' },
  { label: 'Seconds a page', value: pages && seconds ? paceText(seconds / pages) : '-' },
];

function ReadSession({ session: s, book, notes, onEdit }: Props & { onEdit: () => void }) {
  const lib = useLib();
  const router = useRouter();
  const flag = outliers(lib.sessions, lib.settings.outliers_ok).find((f) => f.session.id === s.id);
  return (
    <Sheet
      center
      title={book.title}
      subtitle={`${longDate(s.date)}, logged ${timeOfClock(s.at)}`}
      onTitle={() => router.push(`/book/${book.id}`)}
      leading={<IconButton icon="pencil" label="Edit session" filled onPress={onEdit} />}
    >
      {flag ? (
        <Text color="bad" center accessibilityLiveRegion="polite">
          {flag.reason}
        </Text>
      ) : null}
      <View style={{ gap: space.md, paddingVertical: space.sm }}>
        <Figures center items={figures(s.pages, s.seconds)} />
        {s.start_page != null && s.end_page != null ? (
          <Text variant="label" center>
            Page {s.start_page} to {s.end_page}
          </Text>
        ) : null}
      </View>
      <SessionBadges id={s.id} />
      <Laps session={s} />
      {notes.length ? (
        <View>
          {notes.map((n) => (
            <NoteStill key={n.id} note={n} />
          ))}
        </View>
      ) : null}
    </Sheet>
  );
}

/** What this session earned. Nothing at all when it earned nothing, which is most sessions. */
function SessionBadges({ id }: { id: string }) {
  const list = badgesOnSession(useLib(), id);
  if (!list.length) return null;
  return (
    <View style={{ gap: space.md, paddingBottom: space.sm }}>
      <Text variant="heading" center accessibilityRole="header">
        {list.length === 1 ? 'Badge earned' : `${list.length} badges earned`}
      </Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', alignItems: 'flex-start', rowGap: space.lg }}>
        {list.map((b, i) => (
          // Every one was earned on the date already under the title.
          <BadgeCell key={b.id} cell={{ ...cellOfEarned(b), caption: '' }} size={76} width="33.33%" delay={Math.min(i, 9) * 45} />
        ))}
      </View>
    </View>
  );
}

function Laps({ session: s }: { session: Session }) {
  const c = useColors();
  if (!s.splits?.length) return null;
  return (
    <View>
      {s.splits.map((x, i) => (
        <View key={i} accessible accessibilityLabel={`Lap ${i + 1}, ${plural(x.pages, 'page')} in ${clock(x.seconds)}`} style={{ flexDirection: 'row', gap: space.md, paddingVertical: space.sm, borderBottomWidth: StyleSheet.hairlineWidth, borderColor: c.line }}>
          <Text variant="label" style={{ width: 56 }}>
            Lap {i + 1}
          </Text>
          <Text variant="caption" style={{ flex: 1 }}>
            {plural(x.pages, 'page')}
          </Text>
          <Text variant="heading">{clock(x.seconds)}</Text>
          <Text variant="caption" style={{ width: 84, textAlign: 'right' }}>
            {paceWithUnit(x.seconds / x.pages)}
          </Text>
        </View>
      ))}
    </View>
  );
}

function EditSession({ session: s, book, notes, onDone }: Props & { onDone: () => void }) {
  const close = useClose();
  const { error, attempt } = useAttempt();
  const total = book.total_pages;
  const [draft, setDraft] = useState(() => draftOf(s));
  const [written, setWritten] = useState(() => notes.map(noteDraftOf));
  const now = draftFigures(draft, s, total);
  const end = draftEnd(draft, s, total);

  // One Save for the lot: either all of it is kept or, if something cannot be read, none of it.
  const save = () =>
    attempt(() => {
      const patch = readDraft(draft, s, total);
      const { add, edit, remove } = noteChanges(notes, written);
      const fields = (n: NoteDraft) => ({ kind: n.kind, text: n.text, page: n.page.trim() ? readWhole(n.page, 'Page') : null });
      if (patch || add.length || edit.length || remove.length) {
        act((db) =>
          transaction(db, () => {
            if (patch) editSession(db, s.id, patch);
            for (const id of remove) deleteNote(db, id);
            for (const n of edit) editNote(db, n.id, fields(n));
            for (const n of add) addNote(db, { id: n.id, book_id: book.id, session_id: s.id, at: new Date().toISOString(), date: dayOf(), ...fields(n) });
          }),
        );
      }
      haptic.tap();
      onDone();
    });

  const removeSession = () => {
    const rolls = s.start_page != null && book.current_page === s.end_page;
    confirmDestructive('Delete this session?', `${plural(s.pages, 'page')}. ${rolls ? `Your bookmark goes back to page ${s.start_page}.` : 'Your bookmark stays where it is.'}`, 'Delete session', () => {
      close();
      act((db) => deleteSession(db, s.id));
    });
  };

  const setLap = (lap: LapDraft) => setDraft({ ...draft, laps: draft.laps.map((l) => (l.key === lap.key ? lap : l)) });

  return (
    <Sheet
      center
      title="Edit session"
      subtitle={`${book.title}, ${longDate(s.date)}`}
      closable={false}
      leading={<Button kind="text" title="Cancel" onPress={onDone} style={{ minHeight: TARGET, paddingHorizontal: 0 }} />}
      footer={
        <>
          {error ? (
            <Text color="bad" center accessibilityLiveRegion="polite">
              {error}
            </Text>
          ) : null}
          <Button kind="primary" title="Save session" onPress={save} />
        </>
      }
    >
      <Figures center items={figures(now.pages, now.seconds)} />
      <Section title="Laps" note={draft.laps.length ? 'Pages and time are the laps added up.' : undefined}>
        {draft.laps.length ? (
          // Each box says this itself to a screen reader.
          <View aria-hidden style={{ flexDirection: 'row', gap: space.sm, marginBottom: -space.sm }}>
            <View style={{ width: LAP_NAME }} />
            <Text variant="caption" style={{ flex: 1, paddingLeft: space.md }}>
              Pages
            </Text>
            <Text variant="caption" style={{ flex: 1, paddingLeft: space.md }}>
              Time
            </Text>
            <View style={{ width: TARGET }} />
          </View>
        ) : null}
        {draft.laps.map((l, i) => (
          <LapFields key={l.key} n={i + 1} lap={l} onChange={setLap} onRemove={() => setDraft(removeLap(draft, l.key, s, total))} />
        ))}
        <Button icon="plus" title="Add a lap" onPress={() => setDraft(addLap(draft, s, total))} />
      </Section>
      <Section title={draft.laps.length ? 'Where it started' : 'Pages and time'}>
        <PageField label="From" value={draft.from} onChange={(from) => setDraft({ ...draft, from })} total={total} />
        {draft.laps.length ? (
          <Text variant="caption">{end === null ? 'The last page follows from the laps.' : `With these laps, it ends on page ${end}.`}</Text>
        ) : (
          <>
            <PageField label="To" value={draft.to} onChange={(to) => setDraft({ ...draft, to })} total={total} />
            <DurationField label="Time" seconds={draft.seconds} onChange={(seconds) => setDraft({ ...draft, seconds })} />
          </>
        )}
      </Section>
      <Section title={written.length > 1 ? 'Notes' : 'Note'}>
        {written.map((n) => (
          <View key={n.id} style={{ gap: space.md, paddingBottom: space.md }}>
            <NoteFields value={n} onChange={(v) => setWritten(written.map((x) => (x.id === n.id ? { ...x, ...v } : x)))} autoFocus={n.fresh} />
            <Button kind="danger" title={`Remove this ${n.kind}`} onPress={() => setWritten(written.filter((x) => x.id !== n.id))} />
          </View>
        ))}
        <Button icon="note" title={written.length ? 'Add another note' : 'Add a note'} onPress={() => setWritten([...written, newNote(s.end_page)])} />
      </Section>
      <Section>
        <Button kind="danger" title="Delete session" onPress={removeSession} />
      </Section>
    </Sheet>
  );
}

/** The width of "Lap 12" beside its boxes. */
const LAP_NAME = 48;

function LapFields({ n, lap, onChange, onRemove }: { n: number; lap: LapDraft; onChange: (l: LapDraft) => void; onRemove: () => void }) {
  const c = useColors();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
      <Text variant="label" style={{ width: LAP_NAME }}>
        Lap {n}
      </Text>
      <View style={{ flex: 1 }}>
        <Field label={`Lap ${n} pages`} labelHidden value={lap.pages} onChangeText={(pages) => onChange({ ...lap, pages })} keyboardType="number-pad" selectTextOnFocus />
      </View>
      <View style={{ flex: 1 }}>
        <Field label={`Lap ${n} time`} labelHidden value={lap.time} onChangeText={(time) => onChange({ ...lap, time })} keyboardType="numbers-and-punctuation" selectTextOnFocus />
      </View>
      <IconButton icon="trash" label={`Remove lap ${n}`} color={c.dim} size={18} onPress={onRemove} />
    </View>
  );
}
