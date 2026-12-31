// Charts with a point of view. Columns and bars have their values written on them; the line graphs have axes.
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Circle, Line, Polyline } from 'react-native-svg';
import { radius, space, useColors } from '../theme';
import { roundSteps, tapZones, tickEvery, type Zone } from '../lib/axis';
import { FINISH, type BookProgress } from '../lib/bookProgress';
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
                  : { height: Math.max(2, (i.value / top) * height), backgroundColor: i.outlined ? 'transparent' : i.now ? c.accent : c.bar, borderWidth: i.outlined ? 1 : 0, borderColor: c.dim },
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
/** Room left of a plot for its figures and the axis name, which runs up the side to stay narrow. */
const GUTTER = 44;
/** Space inside the plot for a dot, or a figure under it, on the first or last line. */
const EDGE = 14;

/** The figures up the left side, each centred on its line, and what they count. */
function YAxis({ name, marks, middle }: { name: string; marks: { y: number; text: string }[]; middle: number }) {
  const long = 120;
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none" aria-hidden importantForAccessibility="no-hide-descendants">
      <Text variant="caption" center allowFontScaling={false} numberOfLines={1} style={[tickText, { position: 'absolute', left: (TICK - long) / 2 - 2, top: middle - TICK / 2, width: long, transform: [{ rotate: '-90deg' }] }]}>
        {name}
      </Text>
      {marks.map((m) => (
        <Text key={m.text} variant="caption" allowFontScaling={false} numberOfLines={1} style={[tickText, { position: 'absolute', left: 0, width: GUTTER - 6, top: m.y - TICK / 2, textAlign: 'right' }]}>
          {m.text}
        </Text>
      ))}
    </View>
  );
}

/** Words under the two ends of a plot, and its middle if there are three. */
function Ends({ words, left }: { words: string[]; left: number }) {
  return (
    <View style={{ flexDirection: 'row', justifyContent: words.length > 1 ? 'space-between' : 'center', paddingLeft: left }}>
      {words.map((w, i) => (
        <Text key={i} variant="caption">
          {w}
        </Text>
      ))}
    </View>
  );
}

/**
 * Reading speed as points, in pages a minute. Higher is faster. The dashed line is the average.
 * Give it either `edges`, words under the plot, or `percents`, for a chart that runs from the start of
 * a book to its end: a line at every tenth and a figure on every other one.
 */
export function LineChart({ points, average, selected, onSelect, edges, label, percents }: { points: Point[]; average: number; selected: string | null; onSelect: (id: string) => void; edges: string[]; label: string; percents?: boolean }) {
  const c = useColors();
  const [width, setWidth] = useState(0);
  const height = 170;
  const pad = 10;
  const { ticks, decimals } = roundSteps([...points.map((p) => p.y), average]);
  const lo = ticks[0];
  const hi = ticks[ticks.length - 1];
  const X = (x: number) => GUTTER + EDGE + x * (width - GUTTER - EDGE * 2);
  const Y = (y: number) => height - pad - ((y - lo) / (hi - lo)) * (height - pad * 2);
  return (
    <View style={{ gap: space.xs }}>
      <View onLayout={(e) => setWidth(e.nativeEvent.layout.width)} style={{ height }}>
        {width ? (
          <>
            <Svg width={width} height={height} aria-hidden>
              {ticks.map((t) => (
                <Line key={t} x1={GUTTER} x2={width} y1={Y(t)} y2={Y(t)} stroke={c.line} strokeWidth={1} />
              ))}
              {percents ? TENTHS.map((t) => <Line key={`x${t}`} x1={X(t)} x2={X(t)} y1={Y(hi)} y2={height} stroke={c.line} strokeWidth={1} />) : null}
              <Line x1={GUTTER} x2={width} y1={Y(average)} y2={Y(average)} stroke={c.dim} strokeWidth={1} strokeDasharray="3 5" />
              {points.length > 1 ? <Polyline points={points.map((p) => `${X(p.x)},${Y(p.y)}`).join(' ')} fill="none" stroke={c.accent} strokeWidth={2} /> : null}
              {points.map((p) => (
                <Circle key={p.id} cx={X(p.x)} cy={Y(p.y)} r={p.id === selected ? 7 : 4.5} fill={p.id === selected ? c.ink : c.accent} />
              ))}
            </Svg>
            <YAxis name="pages/min" marks={ticks.map((t) => ({ y: Y(t), text: t.toFixed(decimals) }))} middle={height / 2} />
            {points.map((p) => (
              <Press key={p.id} accessibilityLabel={`${label}: ${p.label}`} onPress={() => onSelect(p.id)} style={{ position: 'absolute', left: X(p.x) - 22, top: Y(p.y) - 22, width: 44, height: 44 }} />
            ))}
          </>
        ) : null}
      </View>
      {percents ? (
        <View style={{ height: TICK }} aria-hidden importantForAccessibility="no-hide-descendants">
          {width
            ? TENTHS.map((t, i) =>
                i % 2 === 0 ? (
                  <Text key={t} variant="caption" center allowFontScaling={false} numberOfLines={1} style={[tickText, { position: 'absolute', left: X(t) - 20, width: 40 }]}>
                    {i * 10}%
                  </Text>
                ) : null,
              )
            : null}
        </View>
      ) : (
        <Ends words={edges} left={GUTTER} />
      )}
    </View>
  );
}

/**
 * How far through a book each reading day got: a dot a day read, joined by straight lines from 0% on
 * the day before the first. A dotted line carries on to the expected finish. Every day has a tick
 * under the plot, and a day read has a taller one. `selected` is a day, or FINISH for the dotted line.
 */
export function ProgressChart({ progress, selected, onSelect, edges, finish, label }: { progress: BookProgress; selected: string | null; onSelect: (date: string) => void; edges: string[]; finish?: string; label: string }) {
  const c = useColors();
  const [width, setWidth] = useState(0);
  const { days, finishedOn, expected, span } = progress;
  const height = 200;
  const pad = 10;
  const axis = 14;
  const X = (x: number) => GUTTER + x * (width - GUTTER - pad);
  const Y = (at: number) => height - pad - at * (height - pad * 2);
  const base = Y(0);
  const last = days[days.length - 1];
  const route = [{ x: 0, at: 0 }, ...days, ...(finishedOn ? [{ x: finishedOn.x, at: 1 }] : [])];
  const every = tickEvery((width - GUTTER - pad) / span);
  const empty = Array.from({ length: Math.floor((span - 1) / every) + 1 }, (_, i) => (1 + i * every) / span);
  const zones = tapZones(days.map((d) => X(d.x)), GUTTER, width, !!expected);
  const zone = (z: Zone) => ({ position: 'absolute', left: z.left, width: z.width, top: 0, height: height + axis, minWidth: 0 }) as const;
  return (
    <View style={{ gap: space.xs }}>
      <View onLayout={(e) => setWidth(e.nativeEvent.layout.width)} style={{ height: height + axis - pad }}>
        {width ? (
          <>
            <Svg width={width} height={height + axis - pad} aria-hidden>
              {TENTHS.map((t) => (
                <Line key={t} x1={GUTTER} x2={width} y1={Y(t)} y2={Y(t)} stroke={t ? c.line : c.dim} strokeWidth={1} />
              ))}
              {empty.map((x) => (
                <Line key={`t${x}`} x1={X(x)} x2={X(x)} y1={base} y2={base + 5} stroke={c.dim} strokeWidth={1} />
              ))}
              {days.map((d) => (
                <Line key={`r${d.date}`} x1={X(d.x)} x2={X(d.x)} y1={base} y2={base + 12} stroke={c.accent} strokeWidth={1.5} />
              ))}
              {expected ? <Line x1={X(last.x)} y1={Y(last.at)} x2={X(1)} y2={Y(1)} stroke={selected === FINISH ? c.ink : c.accent} strokeWidth={2.5} strokeLinecap="round" strokeDasharray="0.1 6" /> : null}
              <Polyline points={route.map((p) => `${X(p.x)},${Y(p.at)}`).join(' ')} fill="none" stroke={c.accent} strokeWidth={2} />
              {finishedOn ? <Circle cx={X(finishedOn.x)} cy={Y(1)} r={5} fill={c.bg} stroke={c.accent} strokeWidth={2} /> : null}
              {days.map((d) => (
                <Circle key={d.date} cx={X(d.x)} cy={Y(d.at)} r={d.date === selected ? 7 : 4.5} fill={d.date === selected ? c.ink : c.accent} />
              ))}
            </Svg>
            {/* A figure on every other line, so they never touch. */}
            <YAxis name="Percent complete" marks={TENTHS.flatMap((t, i) => (i % 2 ? [] : [{ y: Y(t), text: `${i * 10}%` }]))} middle={height / 2} />
            {days.map((d, i) => (
              <Press key={d.date} accessibilityLabel={`${label}: ${shortDate(d.date)}, ${d.percent}%`} accessibilityState={{ selected: d.date === selected }} onPress={() => onSelect(d.date)} style={zone(zones.days[i])} />
            ))}
            {zones.finish ? <Press accessibilityLabel={finish} accessibilityState={{ selected: selected === FINISH }} onPress={() => onSelect(FINISH)} style={zone(zones.finish)} /> : null}
          </>
        ) : null}
      </View>
      <Ends words={edges} left={GUTTER} />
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
