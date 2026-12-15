// The reading calendar, a month at a time. Tap a day for its sessions.
import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { addDays, daysBetween, monthName, shortDate } from '../lib/dates';
import { plural } from '../lib/format';
import { haptic } from '../lib/haptics';
import { yearGrid } from '../lib/habit';
import { shiftMonth } from '../lib/trends';
import { space } from '../theme';
import { heatLevel, HeatCell } from './charts';
import { Pager } from './Pager';
import { Press } from './Press';
import { Text } from './Text';

export type CalendarLens = 'pages' | 'nights';
export type CalendarMode = 'month' | 'year';
type Props = { mode?: CalendarMode; lens: CalendarLens; perDay: Map<string, number>; today: string; first: string; selected: string | null; onSelect: (day: string) => void };

const GAP = 3;

/** A month at a time, paged with arrows or a swipe. Pages shade by pages read; nights by read or not. */
export function Calendar(props: Props) {
  const [width, setWidth] = useState(0);
  return (
    <View onLayout={(e) => setWidth(e.nativeEvent.layout.width)} style={{ gap: space.sm }}>
      {width ? props.mode === 'year' ? <Year {...props} width={width} /> : <Month {...props} width={width} /> : null}
    </View>
  );
}

const describe = (day: string, perDay: Map<string, number>) => `${shortDate(day)}: ${perDay.get(day) ? plural(perDay.get(day)!, 'page') : 'no reading'}`;

function Month({ lens, perDay, today, first, selected, onSelect, width }: Props & { width: number }) {
  const [month, setMonth] = useState(today.slice(0, 7));
  const start = `${month}-01`;
  const lead = new Date(`${start}T12:00:00Z`).getUTCDay();
  const days = daysBetween(start, `${shiftMonth(month, 1)}-01`);
  const size = Math.floor((width - GAP * 6) / 7);
  const inMonth = [...perDay.entries()].filter(([d]) => d.startsWith(month));
  const pages = inMonth.reduce((n, [, p]) => n + p, 0);
  const cells: (string | null)[] = [...Array(lead).fill(null), ...Array.from({ length: days }, (_, i) => addDays(start, i))];
  return (
    <Pager
      title={`${monthName(start)} ${month.slice(0, 4)}`}
      subtitle={lens === 'pages' ? `${plural(pages, 'page')} on ${plural(inMonth.length, 'night')}` : `${plural(inMonth.length, 'night')} of ${days}`}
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
            const level = day > today ? 0 : lens === 'nights' ? (read ? 3 : 0) : heatLevel(read);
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
      </View>
    </Pager>
  );
}

const YGAP = 2;

/** A whole year at once, the way GitHub draws it: a column per week, a row per weekday. */
function Year({ lens, perDay, today, first, selected, onSelect, width }: Props & { width: number }) {
  const [year, setYear] = useState(today.slice(0, 4));
  const { weeks, labels } = yearGrid(year);
  const size = Math.max(4, Math.floor((width - YGAP * (weeks.length - 1)) / weeks.length));
  const inYear = [...perDay.entries()].filter(([d]) => d.startsWith(year));
  const pages = inYear.reduce((n, [, p]) => n + p, 0);
  return (
    <Pager
      title={year}
      subtitle={lens === 'pages' ? `${plural(pages, 'page')} on ${plural(inYear.length, 'night')}` : `${plural(inYear.length, 'night')} read`}
      pageKey={year}
      canBack={!!first && year > first.slice(0, 4)}
      canForward={year < today.slice(0, 4)}
      onBack={() => setYear(String(Number(year) - 1))}
      onForward={() => setYear(String(Number(year) + 1))}
      backLabel="Previous year"
      forwardLabel="Next year"
    >
      <View style={{ gap: YGAP }}>
        <View style={{ height: 14 }} aria-hidden>
          {labels.map((l, i) =>
            l ? (
              <Text key={i} variant="caption" allowFontScaling={false} style={{ fontSize: 10, position: 'absolute', top: 0, left: i * (size + YGAP) }}>
                {l}
              </Text>
            ) : null,
          )}
        </View>
        <View style={{ flexDirection: 'row', gap: YGAP }}>
          {weeks.map((w, i) => (
            <View key={i} style={{ gap: YGAP }}>
              {w.map((day, j) => {
                if (!day) return <View key={j} style={{ width: size, height: size }} />;
                const read = perDay.get(day) || 0;
                const level = day > today ? 0 : lens === 'nights' ? (read ? 3 : 0) : heatLevel(read);
                const cell = <HeatCell size={size} level={level} today={day === today} selected={day === selected} />;
                return day > today ? (
                  <View key={day} style={{ opacity: 0.4 }}>{cell}</View>
                ) : (
                  <Pressable key={day} accessibilityRole="button" accessibilityLabel={describe(day, perDay)} hitSlop={1} onPress={() => { haptic.select(); onSelect(day); }}>
                    {cell}
                  </Pressable>
                );
              })}
            </View>
          ))}
        </View>
      </View>
    </Pager>
  );
}
