// Sessions logged twice over the same pages (two devices offline at once, or a slip), to
// look over in Your data. Nothing changes until the reader deletes one or keeps both.
import { useRouter } from 'expo-router';
import { View } from 'react-native';
import { shortDate, timeOfClock } from '../lib/dates';
import { keepOverlap } from '../lib/db/write';
import { duration, plural } from '../lib/format';
import { haptic } from '../lib/haptics';
import { act, useLib } from '../lib/store';
import { overlapKey, type Overlap } from '../lib/sync/overlaps';
import type { Session } from '../lib/types';
import { space } from '../theme';
import { Button } from './controls';
import { Panel, Row, Section } from './layout';
import { Text } from './Text';

export function Overlaps({ list }: { list: Overlap[] }) {
  const lib = useLib();
  if (!list.length) return null;
  const note = `${list.length === 1 ? 'The same pages were logged twice.' : `The same pages were logged twice in ${plural(list.length, 'place')}.`} This happens when two devices log a session without reaching iCloud in between. Both count toward your totals until you decide.`;
  return (
    <Section title="Logged twice" note={note}>
      <View style={{ gap: space.md }}>
        {list.map((o) => (
          <Pair key={overlapKey(o)} title={lib.books.find((b) => b.id === o.book_id)?.title ?? 'A book'} o={o} />
        ))}
      </View>
    </Section>
  );
}

function Pair({ title, o }: { title: string; o: Overlap }) {
  const router = useRouter();
  const line = (s: Session) => `${shortDate(s.date)}, ${timeOfClock(s.at)}: pages ${s.start_page} to ${s.end_page}${s.seconds ? `, ${duration(s.seconds)}` : ''}`;
  return (
    <Panel>
      <Text variant="heading">{title}</Text>
      <Text variant="caption">{plural(o.pages, 'page')} in both. Open the one that is wrong to delete it, or keep both if you read them twice.</Text>
      <View>
        {[o.a, o.b].map((s) => (
          <Row key={s.id} onPress={() => router.push(`/session/${s.id}`)} label={`Open session, ${line(s)}`} chevron>
            <Text>{line(s)}</Text>
          </Row>
        ))}
      </View>
      <Button
        title="Keep both"
        onPress={() => {
          act((db) => keepOverlap(db, o.a.id, o.b.id));
          haptic.select();
        }}
      />
    </Panel>
  );
}
