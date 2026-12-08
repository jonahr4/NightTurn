import { useRouter } from 'expo-router';
import { longDate } from '../lib/dates';
import { clock } from '../lib/format';
import { useLib } from '../lib/store';
import { Row } from './layout';
import { Text } from './Text';

/** Detail under a chart for the tapped point, leading to the session. */
export function SessionPoint({ id }: { id: string | null }) {
  const lib = useLib();
  const router = useRouter();
  const s = lib.sessions.find((x) => x.id === id);
  if (!s) return <Text variant="caption" center>Tap a point to see that session.</Text>;
  const book = lib.books.find((b) => b.id === s.book_id);
  const rate = `${(60 / s.pace!).toFixed(2)} pages a minute, ${s.pages} pages in ${clock(s.seconds!)}`;
  return (
    <Row onPress={() => router.push(`/session/${s.id}`)} label={`${longDate(s.date)}, ${book?.title}, ${rate}`} chevron>
      <Text variant="label" color="ink">
        {longDate(s.date)}, {book?.title}
        {s.start_page != null ? `, p. ${s.start_page} to ${s.end_page}` : ''}
      </Text>
      <Text variant="caption">{rate}</Text>
    </Row>
  );
}
