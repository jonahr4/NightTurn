import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Button, Field } from '../components/controls';
import { PageField, pageValue, readPage } from '../components/forms';
import { Figures, Section, Sheet } from '../components/layout';
import { NoteRow } from '../components/NoteRow';
import { Text } from '../components/Text';
import { useAttempt, useClose } from '../hooks';
import { confirmDestructive } from '../lib/confirm';
import { longDate, timeOfClock } from '../lib/dates';
import { deleteSession, editSession } from '../lib/db/write';
import { clock, paceText, parseClock, plural } from '../lib/format';
import { haptic } from '../lib/haptics';
import { outliers } from '../lib/outliers';
import { act, useLib } from '../lib/store';
import type { Book, Session } from '../lib/types';
import { space, useColors } from '../theme';

export default function SessionScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const lib = useLib();
  const session = lib.sessions.find((s) => s.id === id);
  const book = lib.books.find((b) => b.id === session?.book_id);
  return session && book ? <Detail session={session} book={book} /> : <Sheet title="Session removed" />;
}

function Detail({ session: s, book }: { session: Session; book: Book }) {
  const lib = useLib();
  const router = useRouter();
  const close = useClose();
  const c = useColors();
  const { error, attempt } = useAttempt();
  const [from, setFrom] = useState(pageValue(s.start_page));
  const [to, setTo] = useState(pageValue(s.end_page));
  const [time, setTime] = useState(s.seconds ? clock(s.seconds) : '');
  const notes = lib.notes.filter((n) => n.session_id === s.id);
  const flag = outliers(lib.sessions, lib.settings.outliers_ok).find((f) => f.session.id === s.id);

  const save = () =>
    attempt(() => {
      const seconds = time.trim() ? parseClock(time) : null;
      if (time.trim() && !seconds) throw new Error('Time looks like 25:30, or 1:05:00.');
      act((db) => editSession(db, s.id, { start_page: readPage(from, book.total_pages, 'From'), end_page: readPage(to, book.total_pages, 'To'), seconds }));
      haptic.tap();
      close();
    });

  const remove = () => {
    const rolls = s.start_page != null && book.current_page === s.end_page;
    confirmDestructive('Delete this session?', `${plural(s.pages, 'page')}. ${rolls ? `Your bookmark goes back to page ${s.start_page}.` : 'Your bookmark stays where it is.'}`, 'Delete session', () => {
      close();
      act((db) => deleteSession(db, s.id));
    });
  };

  return (
    <Sheet title={book.title} subtitle={`${longDate(s.date)}, logged ${timeOfClock(s.at)}`}>
      {flag ? (
        <Text color="bad" accessibilityLiveRegion="polite">
          {flag.reason}
        </Text>
      ) : null}
      <Figures items={[{ label: 'Pages', value: String(s.pages) }, { label: 'Time', value: s.seconds ? clock(s.seconds) : '-' }, { label: 'Seconds a page', value: paceText(s.pace) }]} />
      {s.splits?.length ? (
        <View>
          {s.splits.map((x, i) => (
            <View key={i} accessible accessibilityLabel={`Lap ${i + 1}, ${x.pages} pages in ${clock(x.seconds)}`} style={{ flexDirection: 'row', gap: space.md, paddingVertical: space.sm, borderBottomWidth: StyleSheet.hairlineWidth, borderColor: c.line }}>
              <Text variant="label" style={{ width: 56 }}>
                Lap {i + 1}
              </Text>
              <Text variant="caption" style={{ flex: 1 }}>
                {x.pages} pages
              </Text>
              <Text variant="heading">{clock(x.seconds)}</Text>
              <Text variant="caption" style={{ width: 68, textAlign: 'right' }}>
                {(x.seconds / x.pages).toFixed(1)} s/pg
              </Text>
            </View>
          ))}
        </View>
      ) : null}
      {notes.length ? (
        <View>
          {notes.map((n) => (
            <NoteRow key={n.id} note={n} />
          ))}
        </View>
      ) : null}
      <Button kind="text" icon="note" title="Add a note to this session" style={{ alignSelf: 'flex-start' }} onPress={() => router.push({ pathname: '/note', params: { book: book.id, session: s.id, page: s.end_page == null ? '' : String(s.end_page) } })} />
      <Section title="Correct it">
        <PageField label="From" value={from} onChange={setFrom} total={book.total_pages} />
        <PageField label="To" value={to} onChange={setTo} total={book.total_pages} />
        <Field label="Time" value={time} onChangeText={setTime} keyboardType="numbers-and-punctuation" placeholder="Untimed" hint="Minutes:seconds, or h:mm:ss. Empty if untimed." />
        {s.splits ? <Text variant="caption">Changing pages or time clears the lap splits.</Text> : null}
        {error ? <Text color="bad">{error}</Text> : null}
        <Button kind="primary" title="Save session" onPress={save} />
        <Button kind="danger" title="Delete session" onPress={remove} />
      </Section>
    </Sheet>
  );
}
