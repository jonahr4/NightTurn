import { useLocalSearchParams, useRouter } from 'expo-router';
import { Button } from '../components/controls';
import { Figures, Sheet } from '../components/layout';
import { View } from 'react-native';
import { BadgePage } from '../components/BadgePage';
import { Press } from '../components/Press';
import { RecapLines, StreakNote } from '../components/RecapLines';
import { dayOf } from '../lib/dates';
import { Text } from '../components/Text';
import { badgeLabel, newlyEarned } from '../lib/badges';
import { space } from '../theme';
import { useClose } from '../hooks';
import { clock, paceText } from '../lib/format';
import { recap } from '../lib/insights';
import { useStore } from '../lib/store';

export default function Recap() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const lib = useStore((s) => s.lib);
  const before = useStore((s) => s.before);
  const router = useRouter();
  const close = useClose();
  const r = recap(before ?? lib, lib, id);
  if (!r) return <Sheet title="Logged" />;
  const { session: s, book } = r;
  // Badges this session earned, worked out by comparing the library before and after it.
  const fresh = before ? newlyEarned(before, lib) : [];
  return (
    <Sheet
      title="Logged"
      subtitle={`${book.title}, pages ${s.start_page} to ${s.end_page}`}
      footer={
        <>
          <Button kind="primary" title="Done" onPress={close} />
          <Button kind="text" icon="note" title="Add a note about tonight" onPress={() => router.push({ pathname: '/note', params: { book: book.id, session: s.id, page: String(s.end_page) } })} />
        </>
      }
    >
      <Figures items={[{ label: 'Pages', value: String(s.pages) }, { label: 'Time', value: s.seconds ? clock(s.seconds) : '-' }, { label: 'Seconds a page', value: paceText(s.pace) }]} />
      {fresh.length ? (
        <View style={{ gap: space.sm }}>
          <Text variant="label" color="accent">
            {fresh.length === 1 ? 'A new badge' : `${fresh.length} new badges`}
          </Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.md }}>
            {fresh.slice(0, 3).map((b, i) => (
              <Press key={b.id} accessibilityLabel={`New badge: ${b.text}. Opens the badge`} onPress={() => router.push(`/badge/${encodeURIComponent(b.id)}`)} style={{ alignItems: 'center', gap: space.xs, minHeight: 0 }}>
                <BadgePage kind={b.kind} value={b.value} pct={100} earned book={b.kind === 'finished' ? book : undefined} size={80} delay={250 + i * 220} celebrate={i === 0} />
                <Text variant="caption" center numberOfLines={2} style={{ maxWidth: 104 }}>
                  {badgeLabel(b)}
                </Text>
              </Press>
            ))}
          </View>
        </View>
      ) : null}
      {r.streak ? <StreakNote streak={r.streak} today={dayOf()} /> : null}
      <RecapLines lines={r.lines} />
    </Sheet>
  );
}
