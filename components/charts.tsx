// Charts with a point of view: values written on them, no axes to decode.
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Circle, Line, Polyline } from 'react-native-svg';
import { radius, space, useColors } from '../theme';
import type { BookProgress } from '../lib/bookProgress';
import { shortDate } from '../lib/dates';
import { Press } from './Press';
import { Text } from './Text';

export type Column = { value: number; text?: string; label: string; title: string; now?: boolean; untracked?: boolean; outlined?: boolean };

export function Columns({ items, label, height = 110 }: { items: Column[]; label: string; height?: number }) {
  const c = useColors();
  const top = Math.max(1, ...items.map((i) => i.value));
  return (
    <View accessible accessibilityLabel={`${label}. ${items.map((i) => i.title).join('. ')}`} style={{ flexDirection: 'row', alignItems: 'flex-end', gap: items.length > 8 ? 4 : space.sm }}>
      {items.map((i, n) => (
        <View key={n} style={{ flex: 1, alignItems: 'center', gap: 4 }}>
          <View style={{ height: height + 18, alignSelf: 'stretch', justifyContent: 'flex-end', alignItems: 'center', gap: 2 }}>
            <Text variant="caption" color={i.now ? 'ink' : 'dim'} allowFontScaling={false} numberOfLines={1}>
              {i.untracked ? '' : (i.text ?? '')}
            </Text>
            <View
              style={[
                { alignSelf: 'stretch', borderRadius: radius.spine },
                i.untracked
                  ? { height: 2, borderTopWidth: 1, borderColor: c.line, borderStyle: 'dashed' }
                  : { height: Math.max(2, (i.value / top) * height), backgroundColor: i.outlined ? 'transparent' : i.now ? c.accent : c.raised, borderWidth: i.outlined ? 1 : 0, borderColor: c.dim },
              ]}
            />
          </View>
          <Text variant="caption" allowFontScaling={false} numberOfLines={1} style={{ fontSize: 11, width: '220%', textAlign: 'center' }}>
            {i.label}
          </Text>
        </View>
      ))}
    </View>
  );
}

export type Bar = { label: string; sub?: string; width: number; value: string; muted?: boolean };

export function Bars({ rows }: { rows: Bar[] }) {
  const c = useColors();
  return (
    <View style={{ gap: space.md }}>
      {rows.map((r) => (
        <View key={r.label} accessible accessibilityLabel={`${r.label}, ${r.sub ?? ''}: ${r.value}`} style={{ gap: 4 }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: space.sm, alignItems: 'baseline' }}>
            <Text variant="label" color="ink" style={{ flexShrink: 1 }} numberOfLines={2}>
              {r.label}
              {r.sub ? <Text variant="caption">  {r.sub}</Text> : null}
            </Text>
            <Text variant="label" color="ink">
              {r.value}
            </Text>
          </View>
          <View style={{ height: 8, backgroundColor: c.surface, borderRadius: radius.spine }}>
            <View style={{ width: `${Math.max(2, Math.min(100, r.width))}%`, height: 8, borderRadius: radius.spine, backgroundColor: r.muted ? c.dim : c.accent }} />
          </View>
        </View>
      ))}
    </View>
  );
}

export type Point = { id: string; x: number; y: number; label: string };

const TENTHS = Array.from({ length: 11 }, (_, i) => i / 10);
const TICK = 14;
/** Small figures on a chart's guide lines. Fixed size, so they stay on their lines. */
const tickText = { fontSize: 10, lineHeight: TICK } as const;

/**
 * Reading speed as points. Higher is faster. The dashed line is the average.
 * `percents` marks every tenth of the way across, for a chart that runs from the start of a book to its end.
 */
export function LineChart({ points, average, selected, onSelect, edges, label, percents }: { points: Point[]; average: number; selected: string | null; onSelect: (id: string) => void; edges: string[]; label: string; percents?: boolean }) {
  const c = useColors();
  const [width, setWidth] = useState(0);
  const height = 150;
  const pad = 22;
  const ys = [...points.map((p) => p.y), average];
  const min = Math.min(...ys);
  const max = Math.max(...ys);
  const span = max - min || 1;
  const X = (x: number) => pad + x * (width - pad * 2);
  const Y = (y: number) => height - pad - ((y - min) / span) * (height - pad * 2);
  // Every tenth has its line; on a narrow screen every other one has its figure.
  const every = (width - pad * 2) / 10 < 27 ? 2 : 1;
  return (
    <View style={{ gap: space.xs }}>
      <View onLayout={(e) => setWidth(e.nativeEvent.layout.width)} style={{ height }}>
        {width ? (
          <>
            <Svg width={width} height={height} aria-hidden>
              {percents ? TENTHS.map((t) => <Line key={t} x1={X(t)} x2={X(t)} y1={pad / 2} y2={height - 2} stroke={c.line} strokeWidth={1} />) : null}
              <Line x1={0} x2={width} y1={Y(average)} y2={Y(average)} stroke={c.dim} strokeWidth={1} strokeDasharray="3 5" />
              {points.length > 1 ? <Polyline points={points.map((p) => `${X(p.x)},${Y(p.y)}`).join(' ')} fill="none" stroke={c.accent} strokeWidth={2} /> : null}
              {points.map((p) => (
                <Circle key={p.id} cx={X(p.x)} cy={Y(p.y)} r={p.id === selected ? 7 : 4.5} fill={p.id === selected ? c.ink : c.accent} />
              ))}
            </Svg>
            {points.map((p) => (
              <Press key={p.id} accessibilityLabel={`${label}: ${p.label}`} onPress={() => onSelect(p.id)} style={{ position: 'absolute', left: X(p.x) - 22, top: Y(p.y) - 22, width: 44, height: 44 }} />
            ))}
          </>
        ) : null}
      </View>
      {percents && width ? (
        <View style={{ height: TICK }} aria-hidden importantForAccessibility="no-hide-descendants">
          {TENTHS.map((t, i) =>
            i && i % every === 0 ? (
              <Text key={t} variant="caption" center allowFontScaling={false} style={[tickText, { position: 'absolute', left: X(t) - 20, width: 40 }]}>
                {i * 10}%
              </Text>
            ) : null,
          )}
        </View>
      ) : null}
      <View style={{ flexDirection: 'row', justifyContent: edges.length > 1 ? 'space-between' : 'center' }}>
        {edges.map((e, i) => (
          <Text key={i} variant="caption">
            {e}
          </Text>
        ))}
      </View>
    </View>
  );
}

/**
 * How far through a book each reading day got: a dot a day, dates across, percent up. Under it, the
 * book from first page to last with a line for what each day covered. The line between dots stays
 * level over days without reading and climbs only on a day that has a dot.
 */
export function ProgressChart({ progress, selected, onSelect, edges, label }: { progress: BookProgress; selected: string | null; onSelect: (date: string) => void; edges: string[]; label: string }) {
  const c = useColors();
  const [width, setWidth] = useState(0);
  const { days, finishedOn } = progress;
  const height = 200;
  const gutter = 34;
  const pad = 10;
  const X = (x: number) => gutter + pad + x * (width - gutter - pad * 2);
  const Y = (at: number) => height - pad - at * (height - pad * 2);
  const steps = days.flatMap((d, i) => (i ? [`${X(d.x)},${Y(days[i - 1].at)}`, `${X(d.x)},${Y(d.at)}`] : [`${X(d.x)},${Y(d.at)}`]));
  const picked = days.find((d) => d.date === selected);
  // Each dot is tapped anywhere nearer to it than to the next, so close days do not cover each other.
  const mid = (i: number) => (i <= 0 ? gutter : i >= days.length ? width : (X(days[i - 1].x) + X(days[i].x)) / 2);
  const line = (s: { from: number; to: number }, color: string, key: string) => (
    <View key={key} style={{ position: 'absolute', left: s.from * width, width: Math.max(2, (s.to - s.from) * width - 1.5), height: 8, borderRadius: radius.spine, backgroundColor: color }} />
  );
  return (
    <View style={{ gap: space.md }}>
      <View style={{ gap: space.xs }}>
        <View onLayout={(e) => setWidth(e.nativeEvent.layout.width)} style={{ height }}>
          {width ? (
            <>
              <Svg width={width} height={height} aria-hidden>
                {TENTHS.map((t) => (
                  <Line key={t} x1={gutter} x2={width} y1={Y(t)} y2={Y(t)} stroke={c.line} strokeWidth={1} />
                ))}
                {steps.length > 1 ? <Polyline points={steps.join(' ')} fill="none" stroke={c.accent} strokeWidth={1.5} strokeOpacity={0.5} /> : null}
                {finishedOn ? <Circle cx={X(finishedOn.x)} cy={Y(1)} r={5} fill={c.bg} stroke={c.accent} strokeWidth={2} /> : null}
                {days.map((d) => (
                  <Circle key={d.date} cx={X(d.x)} cy={Y(d.at)} r={d === picked ? 7 : 4.5} fill={d === picked ? c.ink : c.accent} />
                ))}
              </Svg>
              <View style={StyleSheet.absoluteFill} pointerEvents="none" aria-hidden importantForAccessibility="no-hide-descendants">
                {TENTHS.map((t, i) => (
                  <Text key={t} variant="caption" allowFontScaling={false} style={[tickText, { position: 'absolute', left: 0, width: gutter - 6, top: Y(t) - TICK / 2, textAlign: 'right' }]}>
                    {i * 10}%
                  </Text>
                ))}
              </View>
              {days.map((d, i) => (
                <Press
                  key={d.date}
                  accessibilityLabel={`${label}: ${shortDate(d.date)}, ${d.percent}%`}
                  accessibilityState={{ selected: d === picked }}
                  onPress={() => onSelect(d.date)}
                  style={{ position: 'absolute', left: mid(i), width: mid(i + 1) - mid(i), top: 0, height, minWidth: 0 }}
                />
              ))}
            </>
          ) : null}
        </View>
        <View style={{ flexDirection: 'row', justifyContent: edges.length > 1 ? 'space-between' : 'center', paddingLeft: gutter }}>
          {edges.map((e, i) => (
            <Text key={i} variant="caption">
              {e}
            </Text>
          ))}
        </View>
      </View>
      <View style={{ gap: space.xs }} accessible accessibilityLabel={`Your sessions cover ${progress.covered}% of the book`}>
        <Text variant="caption">Your sessions cover {progress.covered}% of the book. Each line is a day.</Text>
        <View style={{ height: 8, borderRadius: radius.spine, backgroundColor: c.raised, overflow: 'hidden' }}>
          {width ? days.flatMap((d) => d.fresh.map((s, i) => line(s, c.accent, `${d.date}-${i}`))) : null}
          {width && picked ? picked.read.map((s, i) => line(s, c.ink, `picked-${i}`)) : null}
        </View>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
          {['0%', '50%', '100%'].map((t) => (
            <Text key={t} variant="caption" allowFontScaling={false} style={tickText}>
              {t}
            </Text>
          ))}
        </View>
      </View>
    </View>
  );
}

export const heatLevel = (pages: number) => (!pages ? 0 : pages < 10 ? 1 : pages < 25 ? 2 : pages < 40 ? 3 : 4);
/** Sessions in a day as a shade: one is the lightest, four or more the brightest. */
export const sessionLevel = (n: number) => Math.min(4, Math.max(0, n));
const HEAT = [0, 0.3, 0.52, 0.76, 1];

export function HeatCell({ level, today, selected, children, size, height }: { level: number; today?: boolean; selected?: boolean; children?: React.ReactNode; size: number; height?: number }) {
  const c = useColors();
  return (
    <View style={{ width: size, height: height ?? size, borderRadius: Math.max(2, Math.min(size, height ?? size) / 7), overflow: 'hidden', backgroundColor: c.raised, borderWidth: selected ? 2 : today ? 1 : 0, borderColor: selected ? c.ink : c.accent, alignItems: 'center', justifyContent: 'center' }}>
      {level ? <View style={[StyleSheet.absoluteFill, { backgroundColor: c.accent, opacity: HEAT[level] }]} /> : null}
      {children}
    </View>
  );
}
