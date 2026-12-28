import { useRouter } from 'expo-router';
import { memo } from 'react';
import { View } from 'react-native';
import { shortDate } from '../lib/dates';
import type { Note } from '../lib/types';
import { useColors } from '../theme';
import { Row } from './layout';
import { leftRule } from './rule';
import { Text } from './Text';

/** A note or quote, each with the accent rule beside it. Quotes are set in serif. */
export const NoteRow = memo(function NoteRow({ note, bookTitle }: { note: Note; bookTitle?: string }) {
  const router = useRouter();
  const c = useColors();
  const where = [bookTitle, note.page === null ? '' : `p. ${note.page}`, shortDate(note.date)].filter(Boolean).join(', ');
  return (
    <Row onPress={() => router.push({ pathname: '/note', params: { id: note.id } })} label={`${note.kind}: ${note.text}. ${where}. Edit`}>
      <View style={leftRule(c)}>
        <Text variant={note.kind === 'quote' ? 'heading' : 'body'}>{note.text}</Text>
        <Text variant="caption">{where}</Text>
      </View>
    </Row>
  );
});
