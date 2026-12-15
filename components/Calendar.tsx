// The reading calendar: a month at a time, or the whole year. Tap a day for its sessions.
import { useRef, useState, type ComponentRef } from 'react';
import { ScrollView, View } from 'react-native';
import { addDays, daysBetween, monthName, monthShort, shortDate, weekStart } from '../lib/dates';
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
type Props = { mode?: CalendarMode; lens: CalendarLens; perDay: Map<string, number>; today: string; first: string; selected: string | null; onSelect: (day: string) => void };

const GAP = 3;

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
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: GAP, minHeight: size * 6 + GAP * 5, alignContent: 'flex-start' }}>
          {cells.map((day, i) => {
            if (!day) return <View key={i} style={{ width: size, height: size }} />;
            const read = perDay.get(day) || 0;
            const level = day > today ? 0 : shade(lens, read);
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
              <Press key={day} accessibilityLabel={describe(day, perDay, lens)} onPress={() => { haptic.select(); onSelect(day); }} style={{ minWidth: size, minHeight: size }}>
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
function Year({ lens, perDay, today, selected, onSelect, width }: Props & { width: number }) {
  const year = today.slice(0, 4);
  const start = weekStart(`${year}-01-01`);
  const weeks = Math.floor(daysBetween(start, `${year}-12-31`) / 7) + 1;
  const size = 16;
  const ref = useRef<ComponentRef<typeof ScrollView>>(null);
  const c = useColors();
  const [week, setWeek] = useState<number | null>(null);
  const nowColumn = Math.floor(daysBetween(start, today) / 7);
  const days = (w: number) => Array.from({ length: 7 }, (_, d) => addDays(start, w * 7 + d));
  const level = (d: string) => (d > today ? 0 : shade(lens, perDay.get(d) || 0));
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
      {week !== null ? (
        <View style={{ flexDirection: 'row', gap: GAP }}>
          {days(week).map((d) => (
            <Press key={d} disabled={d > today} accessibilityLabel={describe(d, perDay, lens)} onPress={() => { haptic.select(); onSelect(d); }} style={{ flex: 1, minWidth: 0, alignItems: 'center', gap: 2 }}>
              <HeatCell size={34} level={level(d)} today={d === today} selected={d === selected} />
              <Text variant="caption" allowFontScaling={false} style={{ fontSize: 11 }}>
                {shortDate(d)}
              </Text>
            </Press>
          ))}
        </View>
      ) : null}
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', flexWrap: 'wrap', gap: space.sm }}>
        <Text variant="caption">{year}, swipe to look back</Text>
        <Legend lens={lens} />
      </View>
    </>
  );
}
