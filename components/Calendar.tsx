// The reading calendar: a month, 17 weeks, or the year. Tap a day for its sessions.
import { useRef, useState, type ComponentRef } from 'react';
import { ScrollView, View } from 'react-native';
import { addDays, daysBetween, monthName, monthShort, shortDate, weekStart } from '../lib/dates';
import { plural } from '../lib/format';
import { haptic } from '../lib/haptics';
import { shiftMonth } from '../lib/trends';
import { space, useColors } from '../theme';
import { heatLevel, HeatCell } from './charts';
import { IconButton } from './controls';
import { Press } from './Press';
import { Text } from './Text';

export type CalendarMode = 'month' | 'weeks' | 'year';
type Props = { mode: CalendarMode; perDay: Map<string, number>; today: string; first: string; selected: string | null; onSelect: (day: string) => void };

const GAP = 3;

export function Calendar(props: Props) {
  const [width, setWidth] = useState(0);
  return (
    <View onLayout={(e) => setWidth(e.nativeEvent.layout.width)} style={{ gap: space.sm }}>
      {width ? props.mode === 'month' ? <Month {...props} width={width} /> : props.mode === 'weeks' ? <Weeks {...props} width={width} /> : <Year {...props} width={width} /> : null}
    </View>
  );
}

const describe = (day: string, perDay: Map<string, number>) => `${shortDate(day)}: ${perDay.get(day) ? plural(perDay.get(day)!, 'page') : 'no reading'}`;

function Month({ perDay, today, first, selected, onSelect, width }: Props & { width: number }) {
  const [month, setMonth] = useState(today.slice(0, 7));
  const start = `${month}-01`;
  const lead = new Date(`${start}T12:00:00Z`).getUTCDay();
  const days = daysBetween(start, `${shiftMonth(month, 1)}-01`);
  const size = Math.floor((width - GAP * 6) / 7);
  const nights = [...perDay.keys()].filter((d) => d.startsWith(month)).length;
  const cells: (string | null)[] = [...Array(lead).fill(null), ...Array.from({ length: days }, (_, i) => addDays(start, i))];
  return (
    <>
      <View style={{ flexDirection: 'row', alignItems: 'center' }}>
        <IconButton icon="back" label="Previous month" disabled={!first || month <= first.slice(0, 7)} onPress={() => setMonth(shiftMonth(month, -1))} />
        <View style={{ flex: 1, alignItems: 'center' }}>
          <Text variant="heading">
            {monthName(start)} {month.slice(0, 4)}
          </Text>
          <Text variant="caption">{plural(nights, 'night')}</Text>
        </View>
        <IconButton icon="chevron" label="Next month" disabled={month >= today.slice(0, 7)} onPress={() => setMonth(shiftMonth(month, 1))} />
      </View>
      <View style={{ flexDirection: 'row', gap: GAP }} accessibilityElementsHidden>
        {['S', 'M', 'T', 'W', 'T', 'F', 'S'].map((d, i) => (
          <Text key={i} variant="caption" center style={{ width: size }}>
            {d}
          </Text>
        ))}
      </View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: GAP }}>
        {cells.map((day, i) => {
          if (!day) return <View key={i} style={{ width: size, height: size }} />;
          const level = day > today ? 0 : heatLevel(perDay.get(day) || 0);
          const cell = (
            <HeatCell size={size} level={level} today={day === today} selected={day === selected}>
              <Text variant="caption" color={level > 2 ? 'onAccent' : day > today ? 'line' : 'ink'} allowFontScaling={false}>
                {Number(day.slice(8))}
              </Text>
            </HeatCell>
          );
          return day > today ? (
            <View key={day}>{cell}</View>
          ) : (
            <Press key={day} accessibilityLabel={describe(day, perDay)} onPress={() => { haptic.select(); onSelect(day); }} style={{ minWidth: size, minHeight: size }}>
              {cell}
            </Press>
          );
        })}
      </View>
    </>
  );
}

/**
 * Small squares are below the 44pt target on their own, so the grid answers by
 * column: tapping a week lists its seven days at full size.
 */
function Grid({ weeks, start, size, perDay, today, selected, onSelect, within }: Props & { weeks: number; start: string; size: number; within?: string }) {
  const [week, setWeek] = useState<number | null>(null);
  const days = (w: number) => Array.from({ length: 7 }, (_, d) => addDays(start, w * 7 + d));
  return (
    <View style={{ gap: space.sm }}>
      <View style={{ flexDirection: 'row', gap: GAP }}>
        {Array.from({ length: weeks }, (_, w) => {
          const mine = days(w);
          const nights = mine.filter((d) => perDay.has(d)).length;
          return (
            <Press
              key={w}
              accessibilityLabel={`Week of ${shortDate(mine[0])}, ${plural(nights, 'night')}`}
              accessibilityState={{ selected: week === w }}
              onPress={() => { haptic.select(); setWeek(week === w ? null : w); }}
              style={{ gap: GAP, minWidth: size, minHeight: size, opacity: week === null || week === w ? 1 : 0.45 }}
            >
              {mine.map((d) =>
                d > today || (within && !d.startsWith(within)) ? (
                  <View key={d} style={{ width: size, height: size }} />
                ) : (
                  <HeatCell key={d} size={size} level={heatLevel(perDay.get(d) || 0)} today={d === today} selected={d === selected} />
                ),
              )}
            </Press>
          );
        })}
      </View>
      {week !== null ? (
        <View style={{ flexDirection: 'row', gap: GAP }}>
          {days(week).map((d) => (
            <Press key={d} disabled={d > today} accessibilityLabel={describe(d, perDay)} onPress={() => onSelect(d)} style={{ flex: 1, minWidth: 0, alignItems: 'center', gap: 2 }}>
              <HeatCell size={34} level={heatLevel(perDay.get(d) || 0)} today={d === today} selected={d === selected} />
              <Text variant="caption" allowFontScaling={false} style={{ fontSize: 11 }}>
                {shortDate(d)}
              </Text>
            </Press>
          ))}
        </View>
      ) : null}
    </View>
  );
}

function Legend() {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: GAP }} accessible accessibilityLabel="Brighter squares mean more pages">
      <Text variant="caption">fewer </Text>
      {[1, 2, 3, 4].map((l) => (
        <HeatCell key={l} size={10} level={l} />
      ))}
      <Text variant="caption"> more pages</Text>
    </View>
  );
}

function Weeks(props: Props & { width: number }) {
  const weeks = 17;
  const start = addDays(weekStart(props.today), -(weeks - 1) * 7);
  const size = Math.floor((props.width - GAP * (weeks - 1)) / weeks);
  return (
    <>
      <Grid {...props} weeks={weeks} start={start} size={size} />
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', flexWrap: 'wrap', gap: space.sm }}>
        <Text variant="caption">Since {shortDate(start)}</Text>
        <Legend />
      </View>
    </>
  );
}

function Year(props: Props & { width: number }) {
  const year = props.today.slice(0, 4);
  const start = weekStart(`${year}-01-01`);
  const weeks = Math.floor(daysBetween(start, `${year}-12-31`) / 7) + 1;
  const size = 16;
  const ref = useRef<ComponentRef<typeof ScrollView>>(null);
  const colors = useColors();
  const nowColumn = Math.floor(daysBetween(start, props.today) / 7);
  return (
    <>
      <ScrollView ref={ref} horizontal showsHorizontalScrollIndicator={false} onContentSizeChange={() => ref.current?.scrollTo({ x: Math.max(0, (nowColumn + 2) * (size + GAP) - props.width), animated: false })}>
        <View>
          <View style={{ height: 20, width: weeks * (size + GAP) }}>
            {Array.from({ length: 12 }, (_, i) => {
              const first = `${year}-${String(i + 1).padStart(2, '0')}-01`;
              return (
                <Text key={i} variant="caption" allowFontScaling={false} style={{ position: 'absolute', left: Math.floor(daysBetween(start, first) / 7) * (size + GAP), color: colors.dim }}>
                  {monthShort(first)}
                </Text>
              );
            })}
          </View>
          <Grid {...props} weeks={weeks} start={start} size={size} within={year} />
        </View>
      </ScrollView>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', flexWrap: 'wrap', gap: space.sm }}>
        <Text variant="caption">{year}, swipe to look back</Text>
        <Legend />
      </View>
    </>
  );
}
