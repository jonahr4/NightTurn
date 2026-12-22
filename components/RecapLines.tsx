import { View } from 'react-native';
import Animated, { FadeInDown, ReduceMotion } from 'react-native-reanimated';
import { addDays, weekdayName } from '../lib/dates';
import { orderLines, streakLine, type RecapLine } from '../lib/insights';
import { space, useColors } from '../theme';
import { Icon, type IconName } from './Icon';
import { Text } from './Text';

const MARKS: Record<NonNullable<RecapLine['tone']> | 'plain', { icon: IconName | null; color: 'accent' | 'good' | 'bad' | 'dim' }> = {
  record: { icon: 'asterisk', color: 'accent' },
  good: { icon: 'up', color: 'good' },
  bad: { icon: 'down', color: 'bad' },
  plain: { icon: null, color: 'dim' },
};

/**
 * What a session changed, one tidy list: records first (the asterisk), then faster or slower (an arrow),
 * then the rest (a small dot). Every line has its mark in the same column and the text in the same ink,
 * so the colour sits in the marks and the list reads as one block.
 */
export function RecapLines({ lines }: { lines: RecapLine[] }) {
  const c = useColors();
  if (!lines.length) return null;
  return (
    <View style={{ gap: space.md }}>
      {orderLines(lines).map((l, i) => {
        const m = MARKS[l.tone ?? 'plain'];
        return (
          <Animated.View key={l.text} entering={FadeInDown.delay(i * 70).duration(220).reduceMotion(ReduceMotion.System)} style={{ flexDirection: 'row', gap: space.md, alignItems: 'flex-start' }}>
            <View style={{ width: 18, height: 23, alignItems: 'center', justifyContent: 'center' }} aria-hidden>
              {m.icon ? <Icon name={m.icon} size={14} color={c[m.color]} weight="semibold" /> : <View style={{ width: 5, height: 5, borderRadius: 3, backgroundColor: c.dim }} />}
            </View>
            <Text style={{ flex: 1 }} weight={l.tone === 'record' ? '600' : undefined}>
              {l.text}
            </Text>
          </Animated.View>
        );
      })}
    </View>
  );
}

/** The streak after a session as a sentence with the last seven nights beside it, not as a stray bullet. */
export function StreakNote({ streak, today }: { streak: { current: number; record: boolean; days: Set<string> }; today: string }) {
  const c = useColors();
  return (
    <Animated.View entering={FadeInDown.duration(220).reduceMotion(ReduceMotion.System)} style={{ flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.md, borderRadius: 16, backgroundColor: c.raised }} accessible accessibilityLabel={streakLine(streak)}>
      <Icon name="moon" size={20} color={c.accent} />
      <View style={{ flex: 1, gap: space.xs }}>
        <Text weight="600">{streakLine(streak)}</Text>
        <View style={{ flexDirection: 'row', gap: 6 }}>
          {[6, 5, 4, 3, 2, 1, 0].map((n) => {
            const day = addDays(today, -n);
            return (
              <View key={day} style={{ alignItems: 'center', gap: 2 }}>
                <View style={{ width: 14, height: 14, borderRadius: 7, backgroundColor: streak.days.has(day) ? c.accent : c.bg }} />
                <Text variant="caption" allowFontScaling={false} style={{ fontSize: 10, lineHeight: 12 }}>
                  {weekdayName(day)[0]}
                </Text>
              </View>
            );
          })}
        </View>
      </View>
    </Animated.View>
  );
}
