// A mark within reach, drawn as the badge it earns: the beige page with its wheel part-filled from
// the last mark passed, then what it is, how much is left, and where you are. Quarter marks of a
// book carry its cover; the streak record (a personal best, not a badge) carries the moon.
import { useRouter } from 'expo-router';
import { View } from 'react-native';
import Animated from 'react-native-reanimated';
import type { Milestone } from '../lib/insights';
import { useLib } from '../lib/store';
import type { BadgeKind } from '../lib/trends';
import { radius, space, useColors } from '../theme';
import { BadgePage, usePagePress } from './BadgePage';
import { Press } from './Press';
import { Text } from './Text';

/** How far from the last mark passed to this one, 0 to 100. */
export const reachPct = (m: Pick<Milestone, 'from' | 'at' | 'to'>) => {
  const span = m.to - m.from;
  return span > 0 ? Math.max(0, Math.min(100, ((m.at - m.from) / span) * 100)) : 0;
};

/** The page to draw for a mark: its badge's kind and value, and the words under the wheel when it is not a badge. */
export function reachFace(m: Milestone): { kind: BadgeKind; value: number; unit?: string } {
  switch (m.kind) {
    case 'book':
      return { kind: 'finished', value: 1, unit: m.goal.startsWith('Finish') ? 'the end' : `to ${m.goal.split(' ')[0]}` };
    case 'pages':
      return { kind: 'pages', value: m.to };
    case 'hours':
      return { kind: 'hours', value: Math.round(m.to / 3600) };
    case 'streak':
      return { kind: 'streak', value: m.to, unit: 'record' };
  }
}

export function Reach({ m, delay = 0 }: { m: Milestone; delay?: number }) {
  const c = useColors();
  const router = useRouter();
  const book = useLib().books.find((b) => b.id === m.bookId);
  const tilt = usePagePress();
  const pct = reachPct(m);
  const face = reachFace(m);
  const go = () => (m.badge ? router.push(`/badge/${encodeURIComponent(m.badge)}`) : book ? router.push(`/book/${book.id}`) : router.push('/badges'));
  return (
    <Press
      accessibilityLabel={`${m.goal}. ${m.need} to go. ${m.of}: ${Math.round(pct)}% of the way from the last mark`}
      accessibilityHint={m.badge ? 'Opens the badge' : book ? 'Opens the book' : 'Opens your badges'}
      onPress={go}
      onPressIn={tilt.onPressIn}
      onPressOut={tilt.onPressOut}
      scale={0.97}
      style={{ flex: 1, minHeight: 0, alignItems: 'center', gap: space.xs, backgroundColor: c.raised, borderRadius: radius.panel, paddingTop: space.lg, paddingBottom: space.md, paddingHorizontal: space.sm }}
    >
      <Animated.View style={tilt.style}>
        <BadgePage kind={face.kind} value={face.value} unit={face.unit} pct={pct} earned={false} book={book} size={78} delay={delay} />
      </Animated.View>
      <Text variant="caption" center numberOfLines={2} style={{ marginTop: space.xs }}>
        {m.goal}
      </Text>
      <Text variant="heading" center>
        {m.need} to go
      </Text>
      <Text variant="caption" center numberOfLines={2}>
        {m.of}
      </Text>
    </Press>
  );
}

/** Two across, the nearest first. */
export function ReachGrid({ list }: { list: Milestone[] }) {
  const rows: Milestone[][] = [];
  for (let i = 0; i < list.length; i += 2) rows.push(list.slice(i, i + 2));
  return (
    <View style={{ gap: space.sm }}>
      {rows.map((row, r) => (
        <View key={row[0].id} style={{ flexDirection: 'row', gap: space.sm }}>
          {row.map((m, i) => (
            <Reach key={m.id} m={m} delay={(r * 2 + i) * 70} />
          ))}
          {row.length === 1 ? <View style={{ flex: 1 }} /> : null}
        </View>
      ))}
    </View>
  );
}
