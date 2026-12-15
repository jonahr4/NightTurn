// One badge, earned or not. Earned: the page, the night, the book that earned it (or a plain note
// when it belongs to no single book), the story from your own sessions, its ladder, and the next one.
// Not yet: what it takes, how far along you are, and the same ladder to look around in.
import { useLocalSearchParams, useRouter } from 'expo-router';
import { View } from 'react-native';
import Animated, { FadeInDown, ReduceMotion, ZoomIn } from 'react-native-reanimated';
import { BadgePage } from '../components/BadgePage';
import { Button } from '../components/controls';
import { Cover } from '../components/Cover';
import { Icon } from '../components/Icon';
import { Panel, Sheet } from '../components/layout';
import { Press } from '../components/Press';
import { Text } from '../components/Text';
import { useToday } from '../hooks';
import { badgeFace, badgeName, badgeStory, badgeTile, MARKS } from '../lib/badges';
import { useLib } from '../lib/store';
import { earned as allEarned } from '../lib/trends';
import { space, useColors } from '../theme';

const enter = (i: number) => FadeInDown.delay(160 + i * 60).duration(240).reduceMotion(ReduceMotion.System);

export default function Badge() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const lib = useLib();
  const today = useToday();
  const router = useRouter();
  const c = useColors();
  const key = decodeURIComponent(String(id));
  const tile = badgeTile(lib, key, today);
  if (!tile) return <Sheet title="That badge is not here" subtitle="It may have gone with a book you removed." />;
  const story = tile.earned ? badgeStory(lib, key, today) : null;
  const book = lib.books.find((b) => b.id === (story ? story.bookId : tile.bookId));
  const got = new Set(allEarned(lib).map((e) => e.id));
  const marks = MARKS[tile.kind];

  const footer = book ? (
    <Button title={`Open ${book.title}`} onPress={() => router.push(`/book/${book.id}`)} />
  ) : (
    <Button title="See all badges" onPress={() => router.push('/badges')} />
  );

  return (
    <Sheet title={tile.name} subtitle={story ? story.when : 'Not earned yet'} footer={footer}>
      <Animated.View entering={ZoomIn.springify().damping(14).reduceMotion(ReduceMotion.System)} style={{ alignItems: 'center', paddingVertical: space.lg }}>
        <BadgePage kind={tile.kind} value={tile.value} pct={tile.progress.pct} earned={!!tile.earned} book={book} size={132} delay={180} />
      </Animated.View>

      {story ? (
        <>
          {/* Which book earned it, or a plain word that no single book did. */}
          <Animated.View entering={enter(0)}>
            {story.bookId && book ? (
              <Press accessibilityLabel={`Earned on ${book.title}. Opens the book`} onPress={() => router.push(`/book/${book.id}`)} style={{ minHeight: 0 }}>
                <Panel style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
                  <Cover book={book} size="s" />
                  <View style={{ flex: 1, gap: 2 }}>
                    <Text variant="caption">Earned on</Text>
                    <Text variant="heading" numberOfLines={2}>
                      {book.title}
                    </Text>
                  </View>
                  <Icon name="chevron" size={14} color={c.dim} />
                </Panel>
              </Press>
            ) : (
              <Panel style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
                <Icon name="moon" size={20} color={c.accent} />
                <View style={{ flex: 1, gap: 2 }}>
                  <Text variant="caption">Earned by</Text>
                  <Text variant="heading">{story.global ? 'Your reading as a whole' : 'A book no longer on your shelves'}</Text>
                </View>
              </Panel>
            )}
          </Animated.View>
          <Animated.View entering={enter(1)} style={{ gap: space.sm }}>
            {story.lines.map((line) => (
              <Text key={line}>{line}</Text>
            ))}
          </Animated.View>
        </>
      ) : (
        <Animated.View entering={enter(0)} style={{ gap: space.sm }}>
          <Text variant="label" color="accent">
            What it takes
          </Text>
          <Text>{tile.needs}</Text>
          <Panel style={{ gap: space.xs, marginTop: space.sm }}>
            <Text variant="heading">{tile.progress.left}</Text>
            <Text variant="caption">{tile.progress.of}</Text>
          </Panel>
          {tile.global ? <Text variant="caption">Any book counts toward this one, so it will not be pinned to a single book.</Text> : null}
        </Animated.View>
      )}

      {marks.length > 1 ? (
        <Animated.View entering={enter(2)} style={{ gap: space.sm }}>
          <Text variant="label" color="accent">
            {marks.filter((m) => got.has(`${tile.kind}-${m}`)).length} of {marks.length} in this ladder
          </Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
            {marks.map((m) => {
              const has = got.has(`${tile.kind}-${m}`);
              const here = m === tile.value;
              return (
                <Press
                  key={m}
                  accessibilityLabel={`${badgeName(tile.kind, m)}${has ? ', earned' : ''}. Opens that badge`}
                  onPress={() => router.setParams({ id: encodeURIComponent(`${tile.kind}-${m}`) })}
                  hitSlop={6}
                  style={{
                    minWidth: 38,
                    minHeight: 28,
                    paddingHorizontal: 8,
                    borderRadius: 14,
                    alignItems: 'center',
                    justifyContent: 'center',
                    borderWidth: 1,
                    borderColor: has ? c.accent : c.line,
                    backgroundColor: here ? (has ? c.accent : c.raised) : 'transparent',
                  }}
                >
                  <Text variant="caption" maxFontSizeMultiplier={1.2} style={{ color: here && has ? c.onAccent : has ? c.accent : c.dim, fontWeight: here ? '700' : '500' }}>
                    {badgeFace({ kind: tile.kind, value: m }).figure}
                  </Text>
                </Press>
              );
            })}
          </View>
        </Animated.View>
      ) : null}

      {story?.next ? (
        <Animated.View entering={enter(3)}>
          <Panel style={{ gap: space.sm }}>
            <Text variant="caption">Next badge</Text>
            <Text variant="heading">{story.next.text}</Text>
            <View accessible accessibilityRole="progressbar" accessibilityLabel={story.next.left} accessibilityValue={{ min: 0, max: 100, now: Math.round(story.next.pct) }} style={{ height: 6, borderRadius: 3, backgroundColor: c.bg, overflow: 'hidden' }}>
              <View style={{ width: `${story.next.pct}%`, height: 6, backgroundColor: c.accent }} />
            </View>
            <Text variant="caption">{story.next.left}</Text>
          </Panel>
        </Animated.View>
      ) : null}
    </Sheet>
  );
}
