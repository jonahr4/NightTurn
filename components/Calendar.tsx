// The reading calendar: a month at a time, or the whole year. Tap a day for its sessions.
import { useEffect, useRef, useState, type ComponentRef } from 'react';
import { ScrollView, View } from 'react-native';
import Animated, { ReduceMotion, useAnimatedStyle, useReducedMotion, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';
import { addDays, daysBetween, monthName, monthShort, shortDate, weekdayName, weekStart } from '../lib/dates';
import { plural } from '../lib/format';
import { haptic } from '../lib/haptics';
import { shiftMonth } from '../lib/trends';
import { space, useColors } from '../theme';
import { heatLevel, HeatCell, sessionLevel } from './charts';
import { Pager } from './Pager';
import { Press } from './Press';
import { Text } from './Text';

export type CalendarLens = 'pages' | 'sessions';
export type CalendarMode = 'month' | 'year';
/** `perDay` holds the lens's figure for each day read: pages, or sessions. */
type Props = { mode?: CalendarMode; lens: CalendarLens; perDay: Map<string, number>; today: string; first: string; selected: string | null; onSelect: (day: string) => void; onWeek?: (start: string | null) => void };

const GAP = 3;
/** Height of the row of a week's days under the year grid: weekday, square, date. */
const DAYS_ROW = 80;
/** Space kept around the year grid so the chosen week's ring (margin -3.5, border 1.5) is never clipped. */
const RING_ROOM = 5;

/** A month at a time, paged with arrows or a swipe. Days shade by pages read, or by sessions logged. */
export function Calendar(props: Props) {
  const [width, setWidth] = useState(0);
  return (
    <View onLayout={(e) => setWidth(e.nativeEvent.layout.width)} style={{ gap: space.sm }}>
      {width ? props.mode === 'year' ? <Year {...props} width={width} /> : <Month {...props} width={width} /> : null}
    </View>
  );
}

const unit = (lens: CalendarLens) => (lens === 'pages' ? 'page' : 'session');
const shade = (lens: CalendarLens, n: number) => (lens === 'pages' ? heatLevel(n) : sessionLevel(n));
const describe = (day: string, perDay: Map<string, number>, lens: CalendarLens) => `${shortDate(day)}: ${perDay.get(day) ? plural(perDay.get(day)!, unit(lens)) : 'no reading'}`;

/** "fewer [four squares] more pages": what the shades mean. */
function Legend({ lens }: { lens: CalendarLens }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: GAP }} accessible accessibilityLabel={`Brighter squares mean more ${unit(lens)}s`}>
      <Text variant="caption">fewer </Text>
      {[1, 2, 3, 4].map((l) => (
        <HeatCell key={l} size={10} level={l} />
      ))}
      <Text variant="caption">{` more ${unit(lens)}s`}</Text>
    </View>
  );
}

function Month({ lens, perDay, today, first, selected, onSelect, width }: Props & { width: number }) {
  const [month, setMonth] = useState(today.slice(0, 7));
  const start = `${month}-01`;
  const lead = new Date(`${start}T12:00:00Z`).getUTCDay();
  const days = daysBetween(start, `${shiftMonth(month, 1)}-01`);
  const size = Math.floor((width - GAP * 6) / 7);
  // A little shorter than wide, so a month and the year grid stand about as tall as each other.
  const tall = Math.round(size * 0.78);
  const inMonth = [...perDay.entries()].filter(([d]) => d.startsWith(month));
  const total = inMonth.reduce((n, [, p]) => n + p, 0);
  const cells: (string | null)[] = [...Array(lead).fill(null), ...Array.from({ length: days }, (_, i) => addDays(start, i))];
  return (
    <Pager
      title={`${monthName(start)} ${month.slice(0, 4)}`}
      subtitle={`${plural(total, unit(lens))} on ${plural(inMonth.length, 'night')}`}
      pageKey={month}
      canBack={!!first && month > first.slice(0, 7)}
      canForward={month < today.slice(0, 7)}
      onBack={() => setMonth(shiftMonth(month, -1))}
      onForward={() => setMonth(shiftMonth(month, 1))}
      backLabel="Previous month"
      forwardLabel="Next month"
    >
      <View style={{ gap: GAP }}>
        <View style={{ flexDirection: 'row', gap: GAP }} aria-hidden>
          {['S', 'M', 'T', 'W', 'T', 'F', 'S'].map((d, i) => (
            <Text key={i} variant="caption" center style={{ width: size }}>
              {d}
            </Text>
          ))}
        </View>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: GAP, alignContent: 'flex-start' }}>
          {cells.map((day, i) => {
            if (!day) return <View key={i} style={{ width: size, height: tall }} />;
            const read = perDay.get(day) || 0;
            const level = day > today ? 0 : shade(lens, read);
            const cell = (
              <HeatCell size={size} height={tall} level={level} today={day === today} selected={day === selected}>
                <Text variant="caption" color={level > 2 ? 'onAccent' : day > today ? 'line' : 'ink'} allowFontScaling={false}>
                  {Number(day.slice(8))}
                </Text>
              </HeatCell>
            );
            return day > today ? (
              <View key={day}>{cell}</View>
            ) : (
              <Press key={day} accessibilityLabel={describe(day, perDay, lens)} onPress={() => { haptic.select(); onSelect(day); }} style={{ minWidth: size, minHeight: tall }}>
                {cell}
              </Press>
            );
          })}
        </View>
      </View>
    </Pager>
  );
}

/**
 * The year as round one drew it: 16pt squares a column per week, scrolled so this week shows,
 * month names along the top. Squares this small are under the 44pt target, so the grid answers
 * by column: tapping a week lists its seven days at full size.
 */
function Year({ lens, perDay, today, selected, onSelect, onWeek, width }: Props & { width: number }) {
  const year = today.slice(0, 4);
  const start = weekStart(`${year}-01-01`);
  const weeks = Math.floor(daysBetween(start, `${year}-12-31`) / 7) + 1;
  // Taller than the first 16pt squares, so the year stands about as tall as a month.
  const size = 22;
  const ref = useRef<ComponentRef<typeof ScrollView>>(null);
  const c = useColors();
  const [week, setWeek] = useState<number | null>(null);
  const nowColumn = Math.floor(daysBetween(start, today) / 7);
  const days = (w: number) => Array.from({ length: 7 }, (_, d) => addDays(start, w * 7 + d));
  const level = (d: string) => (d > today ? 0 : shade(lens, perDay.get(d) || 0));
  const pickWeek = (w: number | null) => {
    setWeek(w);
    onWeek?.(w === null ? null : addDays(start, w * 7));
  };
  // The week's days open underneath by growing into place, so the page below slides down with them.
  const reduce = useReducedMotion();
  const open = useSharedValue(0);
  const [shownWeek, setShownWeek] = useState<number | null>(null);
  useEffect(() => {
    if (week !== null) setShownWeek(week);
    const to = week === null ? 0 : 1;
    open.value = reduce ? to : week === null ? withTiming(0, { duration: 180, reduceMotion: ReduceMotion.System }) : withSpring(1, { mass: 1, stiffness: 260, damping: 26, reduceMotion: ReduceMotion.System });
  }, [week, reduce, open]);
  const drawer = useAnimatedStyle(() => ({ height: open.value * DAYS_ROW, opacity: Math.min(1, open.value * 1.4), transform: [{ translateY: (1 - open.value) * -10 }, { scale: 0.94 + open.value * 0.06 }] }));
  return (
    <>
      <ScrollView ref={ref} horizontal showsHorizontalScrollIndicator={false} onContentSizeChange={() => ref.current?.scrollTo({ x: Math.max(0, (nowColumn + 2) * (size + GAP) - width), animated: false })}>
        <View>
          <View style={{ height: 20, width: weeks * (size + GAP) }} aria-hidden>
            {Array.from({ length: 12 }, (_, i) => {
              const first = `${year}-${String(i + 1).padStart(2, '0')}-01`;
              return (
                <Text key={i} variant="caption" allowFontScaling={false} style={{ position: 'absolute', left: Math.floor(daysBetween(start, first) / 7) * (size + GAP), color: c.dim }}>
                  {monthShort(first)}
                </Text>
              );
            })}
          </View>
          {/* Room above and below for the chosen week's ring, which stands 3.5pt proud of the cells; without it the scroller clips the ring's bottom edge. */}
          <View style={{ flexDirection: 'row', gap: GAP, paddingVertical: RING_ROOM }}>
            {Array.from({ length: weeks }, (_, w) => {
              const mine = days(w);
              const nights = mine.filter((d) => perDay.has(d)).length;
              return (
                <Press
                  key={w}
                  accessibilityLabel={`Week of ${shortDate(mine[0])}, ${plural(nights, 'night')}`}
                  accessibilityState={{ selected: week === w }}
                  onPress={() => { haptic.select(); pickWeek(week === w ? null : w); }}
                  // The chosen week is ringed in the accent on a lifted column, so it is plain which one is open.
                  style={{ gap: GAP, minWidth: size, minHeight: size, padding: 2, margin: -3.5, borderRadius: 6, borderWidth: 1.5, borderColor: week === w ? c.accent : 'transparent', backgroundColor: week === w ? c.surface : undefined, zIndex: week === w ? 1 : 0, opacity: week === null || week === w ? 1 : 0.5 }}
                >
                  {mine.map((d) =>
                    d > today || !d.startsWith(year) ? (
                      <View key={d} style={{ width: size, height: size }} />
                    ) : (
                      <HeatCell key={d} size={size} level={level(d)} today={d === today} selected={d === selected} />
                    ),
                  )}
                </Press>
              );
            })}
          </View>
        </View>
      </ScrollView>
      <Animated.View style={[{ overflow: 'hidden' }, drawer]} pointerEvents={week === null ? 'none' : 'auto'}>
        {shownWeek !== null ? (
          <View style={{ flexDirection: 'row', gap: GAP, paddingTop: space.xs }}>
            {days(shownWeek).map((d) => (
              <Press key={d} disabled={d > today} accessibilityLabel={`${weekdayName(d)}, ${describe(d, perDay, lens)}`} onPress={() => { haptic.select(); onSelect(d); }} style={{ flex: 1, minWidth: 0, alignItems: 'center', gap: 2 }}>
                <Text variant="caption" color={d === selected ? 'accent' : 'ink'} allowFontScaling={false} style={{ fontSize: 12, fontWeight: '600' }}>
                  {weekdayName(d).slice(0, 3)}
                </Text>
                <HeatCell size={34} level={level(d)} today={d === today} selected={d === selected} />
                <Text variant="caption" allowFontScaling={false} style={{ fontSize: 11 }}>
                  {shortDate(d)}
                </Text>
              </Press>
            ))}
          </View>
        ) : null}
      </Animated.View>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', flexWrap: 'wrap', gap: space.sm }}>
        <Text variant="caption">{year}, swipe to look back</Text>
        <Legend lens={lens} />
      </View>
    </>
  );
}
