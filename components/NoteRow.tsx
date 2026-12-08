import { useRouter } from 'expo-router';
import { memo } from 'react';
import { View } from 'react-native';
import { shortDate } from '../lib/dates';
import type { Note } from '../lib/types';
import { useColors } from '../theme';
import { Row } from './layout';
import { Text } from './Text';

/** A note or quote. Quotes are set in serif with a rule beside them. */
export const NoteRow = memo(function NoteRow({ note, bookTitle }: { note: Note; bookTitle?: string }) {
  const router = useRouter();
  const c = useColors();
  const where = [bookTitle, note.page === null ? '' : `p. ${note.page}`, shortDate(note.date)].filter(Boolean).join(', ');
  return (
    <Row onPress={() => router.push({ pathname: '/note', params: { id: note.id } })} label={`${note.kind}: ${note.text}. ${where}. Edit`}>
      <View style={note.kind === 'quote' ? { borderLeftWidth: 2, borderColor: c.accent, paddingLeft: 12 } : undefined}>
        <Text variant={note.kind === 'quote' ? 'heading' : 'body'}>{note.text}</Text>
        <Text variant="caption">{where}</Text>
      </View>
    </Row>
  );
});
