import { useRouter } from 'expo-router';
import { memo } from 'react';
import { View } from 'react-native';
import { shortDate } from '../lib/dates';
import type { Note } from '../lib/types';
import { space, useColors } from '../theme';
import { Row } from './layout';
import { leftRule } from './rule';
import { Text } from './Text';

const whereOf = (note: Note, bookTitle?: string) => [bookTitle, note.page === null ? '' : `p. ${note.page}`, shortDate(note.date)].filter(Boolean).join(', ');

function NoteBody({ note, where }: { note: Note; where: string }) {
  const c = useColors();
  return (
    <View style={leftRule(c)}>
      <Text variant={note.kind === 'quote' ? 'heading' : 'body'}>{note.text}</Text>
      <Text variant="caption">{where}</Text>
    </View>
  );
}

/** The same, only to read: nothing to press. */
export function NoteStill({ note }: { note: Note }) {
  const where = whereOf(note);
  return (
    <View accessible accessibilityLabel={`${note.kind}: ${note.text}. ${where}`} style={{ paddingVertical: space.sm }}>
      <NoteBody note={note} where={where} />
    </View>
  );
}

/** A note or quote, each with the accent rule beside it. Quotes are set in serif. */
export const NoteRow = memo(function NoteRow({ note, bookTitle }: { note: Note; bookTitle?: string }) {
  const router = useRouter();
  const where = whereOf(note, bookTitle);
  return (
    <Row onPress={() => router.push({ pathname: '/note', params: { id: note.id } })} label={`${note.kind}: ${note.text}. ${where}. Edit`}>
      <NoteBody note={note} where={where} />
    </Row>
  );
});
