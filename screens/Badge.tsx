// One badge, earned or not. Earned: the page, the night, the book that earned it (or a plain note
// when it belongs to no single book), the story from your own sessions, its ladder, and the next one.
// Not yet: what it takes, how far along you are, and the same ladder to look around in.
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Platform, View } from 'react-native';
import Animated, { FadeInDown, ReduceMotion, ZoomIn } from 'react-native-reanimated';
import { BadgePage } from '../components/BadgePage';
import { Button } from '../components/controls';
import { Cover } from '../components/Cover';
import { Icon } from '../components/Icon';
import { Ladder } from '../components/Ladder';
import { Panel, Sheet } from '../components/layout';
import { Press } from '../components/Press';
import { Text } from '../components/Text';
import { useToday } from '../hooks';
import { badgeFace, badgeName, badgeStory, badgeTile, MARKS } from '../lib/badges';
import { useLib } from '../lib/store';
import { earned as allEarned } from '../lib/trends';
import { space, useColors } from '../theme';

// The page bounces in and the words follow on iOS. On Android an entrance inside a sheet sometimes
// never runs and leaves its block out of sight and out of the accessibility tree (seen on the
// end-to-end emulator, as with the card in Menu.tsx), so there everything simply appears.
const MOVES = Platform.OS !== 'android';
const enter = (i: number) => (MOVES ? FadeInDown.delay(160 + i * 60).duration(240).reduceMotion(ReduceMotion.System) : undefined);
// One small bounce, settled in about 0.4 s (peaks at about 1.06x; it was 1.16x at damping 15). Reanimated 4
// fills unset spring values with mass 4 and stiffness 900, so all three are set.
const PAGE_IN = MOVES ? ZoomIn.springify().mass(1).stiffness(220).damping(20).reduceMotion(ReduceMotion.System) : undefined;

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
      <Animated.View entering={PAGE_IN} style={{ alignItems: 'center', paddingVertical: space.lg }}>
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
          <Panel style={{ paddingHorizontal: 0, paddingVertical: space.md }}>
            <Ladder
              rungs={marks.map((m) => ({ id: `${tile.kind}-${m}`, figure: badgeFace({ kind: tile.kind, value: m }).figure, name: badgeName(tile.kind, m), earned: got.has(`${tile.kind}-${m}`), here: m === tile.value }))}
              onOpen={(next) => router.setParams({ id: encodeURIComponent(next) })}
            />
          </Panel>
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
