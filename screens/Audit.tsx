// Sessions that look mislogged, each with why, to fix or to keep. Nothing changes until the
// reader opens one and edits or deletes it, or says it is right.
import { useRouter } from 'expo-router';
import { View } from 'react-native';
import { Button } from '../components/controls';
import { Empty, Panel, Row, Sheet } from '../components/layout';
import { Text } from '../components/Text';
import { longDate } from '../lib/dates';
import { keepSession } from '../lib/db/write';
import { clock, plural } from '../lib/format';
import { haptic } from '../lib/haptics';
import { outliers } from '../lib/outliers';
import { act, useLib } from '../lib/store';
import { space } from '../theme';

export default function Audit() {
  const lib = useLib();
  const router = useRouter();
  const flags = outliers(lib.sessions, lib.settings.outliers_ok);
  return (
    <Sheet title="Check for mistakes" subtitle="Sessions that look unlike your others. Open one to fix or delete it, or keep it if it is right. Until then they count as logged.">
      {flags.length ? (
        flags.map(({ session: s, reason, metric }) => {
          const title = lib.books.find((b) => b.id === s.book_id)?.title ?? 'Unknown book';
          const what = `${plural(s.pages, 'page')}${s.seconds ? ` in ${clock(s.seconds)}` : ''}`;
          return (
            <Panel key={s.id}>
              <Row onPress={() => router.push(`/session/${s.id}`)} label={`Open session: ${title}, ${longDate(s.date)}, ${what}. ${reason}`} chevron>
                <Text variant="heading">{title}</Text>
                <Text variant="caption">
                  {longDate(s.date)}, {what}
                </Text>
              </Row>
              <Text variant="heading" color="accent">
                {metric}
              </Text>
              <Text>{reason}</Text>
              <View style={{ flexDirection: 'row', gap: space.sm }}>
                <Button title="Open to fix" onPress={() => router.push(`/session/${s.id}`)} style={{ flex: 1 }} />
                <Button
                  title="It's right"
                  onPress={() => {
                    act((db) => keepSession(db, s.id));
                    haptic.select();
                  }}
                  style={{ flex: 1 }}
                />
              </View>
            </Panel>
          );
        })
      ) : (
        <Empty title="Nothing looks off" body="Every session is in line with how you read. Sessions far faster or slower than your usual, very long ones, or laps tapped twice would show up here." />
      )}
    </Sheet>
  );
}
