// A mark within reach, drawn as the badge it earns: the beige page with its wheel part-filled from
// the last mark passed, then what it is, how much is left, and where you are. Quarter marks of a
// book carry its cover; the streak record (a personal best, not a badge) carries the moon.
import { useRouter } from 'expo-router';
import { View } from 'react-native';
import Animated from 'react-native-reanimated';
import type { Milestone } from '../lib/insights';
import { useLib } from '../lib/store';
import type { BadgeKind } from '../lib/trends';
import { space } from '../theme';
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

/**
 * One mark, drawn like the earned badges below it (BadgeCell): the page, what it is, and how much is
 * left in the accent. How far along you are stays in the spoken label.
 */
export function Reach({ m, delay = 0, size = 84 }: { m: Milestone; delay?: number; size?: number }) {
  const router = useRouter();
  const book = useLib().books.find((b) => b.id === m.bookId);
  const tilt = usePagePress();
  const pct = reachPct(m);
  const face = reachFace(m);
  const go = () => (m.badge ? router.push(`/badge/${encodeURIComponent(m.badge)}`) : book ? router.push(`/book/${book.id}`) : router.push('/badges'));
  return (
    <View style={{ width: '33.33%', alignItems: 'center' }}>
      <Press
        accessibilityLabel={`${m.goal}. ${m.need} to go. ${m.of}: ${Math.round(pct)}% of the way from the last mark`}
        accessibilityHint={m.badge ? 'Opens the badge' : book ? 'Opens the book' : 'Opens your badges'}
        onPress={go}
        onPressIn={tilt.onPressIn}
        onPressOut={tilt.onPressOut}
        scale={0.95}
        style={{ alignItems: 'center', justifyContent: 'flex-start', gap: space.xs, paddingHorizontal: space.xs, minHeight: 0 }}
      >
        <Animated.View style={tilt.style}>
          <BadgePage kind={face.kind} value={face.value} unit={face.unit} pct={pct} earned={false} book={book} size={size} delay={delay} />
        </Animated.View>
        <Text variant="label" center numberOfLines={2} style={{ marginTop: space.xs, maxWidth: size + 24 }}>
          {m.goal}
        </Text>
        <Text variant="caption" center color="accent" numberOfLines={1}>
          {m.need} to go
        </Text>
      </Press>
    </View>
  );
}

/** Three across, the nearest first, each the same width as the earned badges below. */
export function ReachGrid({ list }: { list: Milestone[] }) {
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'flex-start', rowGap: space.lg }}>
      {list.map((m, i) => (
        <Reach key={m.id} m={m} delay={Math.min(i, 9) * 45} />
      ))}
    </View>
  );
}
