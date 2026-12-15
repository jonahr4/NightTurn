// The months chart as a strip you drag: it follows the finger and settles on any month boundary,
// so the six months in view are always whole months. Arrows jump six at a time.
import { useEffect, useRef, useState } from 'react';
import { ScrollView, View, type NativeScrollEvent, type NativeSyntheticEvent, type ScrollViewInstance } from 'react-native';
import { windowStart } from '../lib/habit';
import { monthName, monthShort } from '../lib/dates';
import { plural } from '../lib/format';
import { radius, space, useColors } from '../theme';
import { IconButton } from './controls';
import { Text } from './Text';

export type StripMonth = { key: string; value: number; tracked: boolean; current: boolean; title: string };
const SHOWN = 6;
const BAR = 110;

type Props = { months: StripMonth[]; measure: string; start: number; onStart: (i: number) => void; range: string };

export function MonthStrip({ months, measure, start, onStart, range }: Props) {
  const c = useColors();
  const ref = useRef<ScrollViewInstance>(null);
  const [width, setWidth] = useState(0);
  const cell = width / SHOWN;
  const last = months.length - SHOWN;
  const top = Math.max(1, ...months.map((m) => m.value));
  const goTo = (i: number, animated = true) => ref.current?.scrollTo({ x: Math.max(0, Math.min(last, i)) * cell, animated });
  // Begin at the newest months.
  useEffect(() => {
    if (cell) goTo(last, false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cell, last]);
  const onScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const i = windowStart(e.nativeEvent.contentOffset.x, cell, months.length);
    if (i !== start) onStart(i);
  };
  return (
    <View style={{ gap: space.sm }}>
      <View style={{ flexDirection: 'row', alignItems: 'center' }}>
        <IconButton icon="back" label="Six months earlier" disabled={start <= 0} onPress={() => goTo(start - SHOWN)} />
        <View style={{ flex: 1, alignItems: 'center' }} accessible accessibilityRole="header">
          <Text variant="heading" numberOfLines={1}>{range}</Text>
        </View>
        <IconButton icon="chevron" label="Six months later" disabled={start >= last} onPress={() => goTo(start + SHOWN)} />
      </View>
      <View onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
        {width ? (
          <ScrollView
            ref={ref}
            horizontal
            showsHorizontalScrollIndicator={false}
            snapToInterval={cell}
            snapToAlignment="start"
            decelerationRate="fast"
            scrollEventThrottle={16}
            onScroll={onScroll}
            accessibilityLabel={`${measure} per month. ${months.slice(start, start + SHOWN).map((m) => m.title).join('. ')}`}
          >
            {months.map((m, i) => {
              const showYear = m.key.endsWith('-01') || i === 0;
              return (
                <View key={m.key} style={{ width: cell, paddingHorizontal: 4, alignItems: 'center', gap: 4 }}>
                  <View style={{ height: BAR + 18, alignSelf: 'stretch', justifyContent: 'flex-end', alignItems: 'center', gap: 2 }}>
                    <Text variant="caption" color={m.current ? 'ink' : 'dim'} allowFontScaling={false} numberOfLines={1}>
                      {m.tracked ? String(m.value) : ''}
                    </Text>
                    <View
                      style={
                        m.tracked
                          ? { alignSelf: 'stretch', borderRadius: radius.spine, height: Math.max(2, (m.value / top) * BAR), backgroundColor: m.current ? c.accent : c.raised }
                          : { alignSelf: 'stretch', height: 2, borderTopWidth: 1, borderColor: c.line, borderStyle: 'dashed' }
                      }
                    />
                  </View>
                  <Text variant="caption" allowFontScaling={false} numberOfLines={1} style={{ fontSize: 11 }}>{monthShort(`${m.key}-01`)}</Text>
                  <Text variant="caption" allowFontScaling={false} numberOfLines={1} style={{ fontSize: 10, height: 13 }}>{showYear ? m.key.slice(0, 4) : ' '}</Text>
                </View>
              );
            })}
          </ScrollView>
        ) : null}
      </View>
    </View>
  );
}

export const stripTitle = (name: string, m: { pages: number; sessions: number; nights: number }, tracked: boolean, measure: 'pages' | 'sessions' = 'pages') =>
  tracked ? `${name}: ${measure === 'pages' ? plural(m.pages, 'page') : plural(m.sessions, 'session')} on ${plural(m.nights, 'night')}` : `${name}: before tracking began`;
export const stripName = (key: string) => monthName(`${key}-01`);
