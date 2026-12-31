import { useRouter } from 'expo-router';
import { View } from 'react-native';
import { longDate } from '../lib/dates';
import { clock } from '../lib/format';
import { sessionDetail, ordinal } from '../lib/speedWords';
import { useLib } from '../lib/store';
import { useColors } from '../theme';
import { Cover } from './Cover';
import { Row } from './layout';
import { leftRule } from './rule';
import { Text } from './Text';

/**
 * Detail under a chart for the tapped point, leading to the session. `cover` is for charts on a page
 * that does not already show which book it is: the cover then stands in for the accent bar.
 */
export function SessionPoint({ id, cover = true }: { id: string | null; cover?: boolean }) {
  const c = useColors();
  const lib = useLib();
  const router = useRouter();
  const s = lib.sessions.find((x) => x.id === id);
  if (!s) return <Text variant="caption" center>Tap a point to see that session.</Text>;
  const book = lib.books.find((b) => b.id === s.book_id);
  const rate = `${(60 / s.pace!).toFixed(2)} pages a minute, ${s.pages} pages in ${clock(s.seconds!)}`;
  const d = sessionDetail(s, lib.sessions);
  const more = d
    ? [
        d.vsUsual == null ? '' : Math.abs(d.vsUsual) < 2 ? 'Right at your usual pace.' : `${Math.round(Math.abs(d.vsUsual))}% ${d.vsUsual > 0 ? 'faster' : 'slower'} than your usual.`,
        d.of > 1 ? (d.rank === 1 ? `Your fastest of ${d.of} timed sessions.` : `Your ${ordinal(d.rank)} fastest of ${d.of}.`) : '',
        d.laps > 1 && d.bestLap ? `Best of its ${d.laps} laps: ${clock(d.bestLap)}.` : '',
      ]
        .filter(Boolean)
        .join(' ')
    : '';
  const showCover = cover && !!book;
  return (
    <Row onPress={() => router.push(`/session/${s.id}`)} label={`${longDate(s.date)}, ${book?.title}, ${rate}. ${more}`} leading={showCover ? <Cover book={book} size="m" /> : undefined} chevron>
      {/* On Progress the cover stands in for the accent bar; on a book's own page the bar stays. */}
      <View style={showCover ? { gap: 2 } : [leftRule(c), { gap: 2 }]}>
        <Text variant="label" color="ink">
          {longDate(s.date)}, {book?.title}
          {s.start_page != null ? `, p. ${s.start_page} to ${s.end_page}` : ''}
        </Text>
        <Text variant="caption">{rate}</Text>
        {more ? <Text variant="caption">{more}</Text> : null}
      </View>
    </Row>
  );
}
