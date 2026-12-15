// One badge: the medal, when it was earned, the story behind it from your own sessions, where it
// sits in its ladder, and how far it is to the next one.
import { useLocalSearchParams, useRouter } from 'expo-router';
import { View } from 'react-native';
import Animated, { ReduceMotion, ZoomIn } from 'react-native-reanimated';
import { Button } from '../components/controls';
import { Panel, Sheet } from '../components/layout';
import { Medal } from '../components/Medal';
import { Text } from '../components/Text';
import { useToday } from '../hooks';
import { badgeStory } from '../lib/badges';
import { count } from '../lib/format';
import { useLib } from '../lib/store';
import { space, useColors } from '../theme';

export default function Badge() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const lib = useLib();
  const today = useToday();
  const router = useRouter();
  const c = useColors();
  const story = badgeStory(lib, decodeURIComponent(String(id)), today);
  if (!story) return <Sheet title="That badge is not here" subtitle="It may have gone with a session you deleted." />;
  const { badge, ladder, next } = story;
  const book = lib.books.find((b) => b.id === story.bookId);

  return (
    <Sheet title={badge.text} subtitle={story.when} footer={book ? <Button title={`Open ${book.title}`} onPress={() => router.push(`/book/${book.id}`)} /> : undefined}>
      <Animated.View entering={ZoomIn.springify().damping(14).reduceMotion(ReduceMotion.System)} style={{ alignItems: 'center', paddingVertical: space.lg }}>
        <Medal badge={badge} size={132} />
      </Animated.View>

      <View style={{ gap: space.sm }}>
        {story.lines.map((line) => (
          <Text key={line}>{line}</Text>
        ))}
      </View>

      {ladder ? (
        <View style={{ gap: space.sm }}>
          <Text variant="label" color="accent">
            {ladder.earned} of {ladder.total} {badge.kind === 'pages' ? 'page' : badge.kind === 'hours' ? 'hour' : 'streak'} badges
          </Text>
          <View accessible accessibilityLabel={`${ladder.earned} of ${ladder.total} earned`} style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
            {ladder.marks.map((m, i) => {
              const got = i < ladder.earned;
              const here = m === ladder.reached;
              return (
                <View
                  key={m}
                  style={{
                    minWidth: 34,
                    height: 24,
                    paddingHorizontal: 6,
                    borderRadius: 12,
                    alignItems: 'center',
                    justifyContent: 'center',
                    borderWidth: 1,
                    borderColor: got ? c.accent : c.line,
                    backgroundColor: here ? c.accent : 'transparent',
                  }}
                >
                  <Text
                    variant="caption"
                    maxFontSizeMultiplier={1.2}
                    style={{
                      color: here ? c.onAccent : got ? c.accent : c.dim,
                      fontWeight: here ? '700' : '500',
                    }}
                  >
                    {m >= 10000 ? `${m / 1000}k` : count(m)}
                  </Text>
                </View>
              );
            })}
          </View>
        </View>
      ) : null}

      {next ? (
        <Panel style={{ gap: space.sm }}>
          <Text variant="caption">Next badge</Text>
          <Text variant="heading">{next.text}</Text>
          <View
            accessible
            accessibilityRole="progressbar"
            accessibilityLabel={`${next.left}`}
            accessibilityValue={{ min: 0, max: 100, now: Math.round(next.pct) }}
            style={{
              height: 6,
              borderRadius: 3,
              backgroundColor: c.bg,
              overflow: 'hidden',
            }}
          >
            <View
              style={{
                width: `${next.pct}%`,
                height: 6,
                backgroundColor: c.accent,
              }}
            />
          </View>
          <Text variant="caption">{next.left}</Text>
        </Panel>
      ) : null}
    </Sheet>
  );
}
