// iCloud in Settings: whether sync is on, when it last worked, what any problem means, and
// sessions logged twice over the same pages (two devices offline at once) to look over.
import { useRouter } from 'expo-router';
import { View } from 'react-native';
import { getState } from '../lib/sync/clock';
import { openOverlaps, overlapKey } from '../lib/sync/overlaps';
import { describeSync } from '../lib/sync/status';
import { shortDate, timeOfClock } from '../lib/dates';
import { duration, plural } from '../lib/format';
import { keepOverlap } from '../lib/db/write';
import { haptic } from '../lib/haptics';
import { act, database, useLib, useStore } from '../lib/store';
import type { Session } from '../lib/types';
import { space } from '../theme';
import { Button } from './controls';
import { Panel, Row, Section } from './layout';
import { Text } from './Text';

const syncedAt = () => {
  try {
    const v = Number(getState(database(), 'synced_at'));
    return Number.isFinite(v) && v > 0 ? v : null;
  } catch {
    return null;
  }
};

export function SyncPanel() {
  const lib = useLib();
  const cloud = useStore((s) => s.cloud);
  const report = useStore((s) => s.sync);
  const view = describeSync({ available: cloud, report, syncedAt: syncedAt(), now: Date.now() });
  const twice = openOverlaps(lib.sessions, lib.settings.overlaps_ok);

  return (
    <Section title="iCloud sync">
      <View accessible accessibilityLabel={`iCloud sync: ${view.title}. ${view.body}`} style={{ gap: space.xs }}>
        <Text variant="label" color={view.tone === 'good' ? 'good' : view.tone === 'bad' ? 'bad' : 'ink'}>
          {view.title}
        </Text>
        <Text color="dim">{view.body}</Text>
      </View>
      {twice.length ? (
        <View style={{ gap: space.md }}>
          <Text>
            {twice.length === 1 ? 'The same pages were logged twice.' : `The same pages were logged twice in ${plural(twice.length, 'place')}.`} This happens when two devices
            log a session without reaching iCloud in between. Both count toward your totals until you decide.
          </Text>
          {twice.map((o) => (
            <Overlap key={overlapKey(o)} title={lib.books.find((b) => b.id === o.book_id)?.title ?? 'A book'} pages={o.pages} a={o.a} b={o.b} />
          ))}
        </View>
      ) : null}
    </Section>
  );
}

function Overlap({ title, pages, a, b }: { title: string; pages: number; a: Session; b: Session }) {
  const router = useRouter();
  const line = (s: Session) => `${shortDate(s.date)}, ${timeOfClock(s.at)}: pages ${s.start_page} to ${s.end_page}${s.seconds ? `, ${duration(s.seconds)}` : ''}`;
  return (
    <Panel>
      <Text variant="heading">{title}</Text>
      <Text variant="caption">{plural(pages, 'page')} in both. Open the one that is wrong to delete it, or keep both if you read them twice.</Text>
      <View>
        {[a, b].map((s) => (
          <Row key={s.id} onPress={() => router.push(`/session/${s.id}`)} label={`Open session, ${line(s)}`} chevron>
            <Text>{line(s)}</Text>
          </Row>
        ))}
      </View>
      <Button
        title="Keep both"
        onPress={() => {
          act((db) => keepOverlap(db, a.id, b.id));
          haptic.select();
        }}
      />
    </Panel>
  );
}
