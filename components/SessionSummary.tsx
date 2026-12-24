// What a session changed, told the same way after logging pages (Logged) and after finishing a book
// (You finished it): centred figures, the streak, the records and other lines, new badges, then when
// the book should be done. Both screens are built from these pieces, so they cannot drift apart.
import { useRouter } from 'expo-router';
import { View } from 'react-native';
import Animated, { FadeInDown, ReduceMotion } from 'react-native-reanimated';
import { badgeLabel } from '../lib/badges';
import type { Earned } from '../lib/trends';
import { addDays, dayOf, weekdayName } from '../lib/dates';
import { orderLines, streakLine, type RecapLine } from '../lib/insights';
import type { Book } from '../lib/types';
import { radius, space, useColors } from '../theme';
import { BadgePage } from './BadgePage';
import { Icon, type IconName } from './Icon';
import { Figures, Panel, Section } from './layout';
import { Press } from './Press';
import { Text } from './Text';

type Streak = { current: number; record: boolean; days: Set<string> };
export type Summary = { lines: RecapLine[]; streak: Streak | null; finish: { when: string; why: string[] } | null };

const MARKS: Record<NonNullable<RecapLine['tone']> | 'plain', { icon: IconName | null; color: 'accent' | 'good' | 'bad' | 'dim' }> = {
  record: { icon: 'medal', color: 'accent' },
  good: { icon: 'up', color: 'good' },
  bad: { icon: 'down', color: 'bad' },
  plain: { icon: null, color: 'dim' },
};

/** Three numbers in a row, each centred over its label. */
export function SummaryFigures({ items }: { items: { label: string; value: string }[] }) {
  return <Figures center items={items} />;
}

/**
 * The rest of the summary, in one order on both screens: streak, lines, new badges, then the
 * estimated finish. Each part only shows when it has something to say.
 */
export function SessionSummary({ summary, fresh, book }: { summary: Summary | null; fresh: Earned[]; book: Book }) {
  return (
    <>
      {summary?.streak ? <StreakNote streak={summary.streak} today={dayOf()} /> : null}
      <RecapLines lines={summary?.lines ?? []} />
      <NewBadges fresh={fresh} book={book} />
      {summary?.finish ? <FinishEstimate finish={summary.finish} /> : null}
    </>
  );
}

/**
 * Records first (a medal), then faster or slower (an arrow), then the rest (a small dot). Every line has
 * its mark in the same column and its text in the same ink, so the colour sits in the marks.
 */
export function RecapLines({ lines }: { lines: RecapLine[] }) {
  const c = useColors();
  if (!lines.length) return null;
  return (
    <View style={{ gap: space.md }}>
      {orderLines(lines).map((l, i) => {
        const m = MARKS[l.tone ?? 'plain'];
        const record = l.tone === 'record';
        return (
          <Animated.View key={l.text} entering={FadeInDown.delay(i * 70).duration(220).reduceMotion(ReduceMotion.System)} style={{ flexDirection: 'row', gap: space.md, alignItems: 'center' }}>
            <View style={{ width: 28, height: 28, alignItems: 'center', justifyContent: 'center', borderRadius: 14, backgroundColor: record ? c.raised : undefined }} aria-hidden>
              {m.icon ? <Icon name={m.icon} size={record ? 16 : 14} color={c[m.color]} weight="semibold" /> : <View style={{ width: 5, height: 5, borderRadius: 3, backgroundColor: c.dim }} />}
            </View>
            <Text style={{ flex: 1 }} weight={record ? '600' : undefined}>
              {l.text}
            </Text>
          </Animated.View>
        );
      })}
    </View>
  );
}

/** The streak as a sentence, with the last seven nights spread across the full width under it. */
export function StreakNote({ streak, today }: { streak: Streak; today: string }) {
  const c = useColors();
  return (
    <Animated.View entering={FadeInDown.duration(220).reduceMotion(ReduceMotion.System)} style={{ gap: space.md, padding: space.lg, borderRadius: radius.panel, backgroundColor: c.raised }} accessible accessibilityLabel={streakLine(streak)}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
        <Icon name="moon" size={20} color={c.accent} />
        <Text weight="600" style={{ flex: 1 }}>
          {streakLine(streak)}
        </Text>
      </View>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: space.xs }}>
        {[6, 5, 4, 3, 2, 1, 0].map((n) => {
          const day = addDays(today, -n);
          return (
            <View key={day} style={{ alignItems: 'center', gap: space.xs, minWidth: 28 }}>
              <View style={{ width: 20, height: 20, borderRadius: 10, backgroundColor: streak.days.has(day) ? c.accent : c.bg }} />
              <Text variant="caption" allowFontScaling={false} style={{ fontSize: 11, lineHeight: 13 }}>
                {weekdayName(day)[0]}
              </Text>
            </View>
          );
        })}
      </View>
    </Animated.View>
  );
}

/** Badges this session earned, in their own section. Each opens its page. */
export function NewBadges({ fresh, book }: { fresh: Earned[]; book: Book }) {
  const router = useRouter();
  if (!fresh.length) return null;
  return (
    <Section title={fresh.length === 1 ? 'A new badge' : `${fresh.length} new badges`}>
      {/* Badges line up along their tops, with room between them; a name that wraps to two lines pushes only its own text down. */}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', alignItems: 'flex-start', columnGap: space.xl, rowGap: space.lg }}>
        {fresh.slice(0, 3).map((b, i) => (
          <Press key={b.id} accessibilityLabel={`New badge: ${b.text}. Opens the badge`} onPress={() => router.push(`/badge/${encodeURIComponent(b.id)}`)} style={{ width: 104, alignItems: 'center', justifyContent: 'flex-start', gap: space.xs, minHeight: 0 }}>
            <BadgePage kind={b.kind} value={b.value} pct={100} earned book={b.kind === 'finished' ? book : undefined} size={80} delay={250 + i * 220} celebrate={i === 0} />
            <Text variant="caption" center numberOfLines={2} style={{ maxWidth: 104 }}>
              {badgeLabel(b)}
            </Text>
          </Press>
        ))}
      </View>
    </Section>
  );
}

/** When the book should be done, with the reasoning under it so the date is never a bare claim. */
export function FinishEstimate({ finish }: { finish: { when: string; why: string[] } }) {
  const c = useColors();
  return (
    <Section title="Estimated finish">
      <Panel style={{ gap: space.xs, backgroundColor: c.raised }}>
        <Text variant="title" color="accent">
          {finish.when}
        </Text>
        {finish.why.map((w) => (
          <Text key={w} color="dim">
            {w}
          </Text>
        ))}
      </Panel>
    </Section>
  );
}
