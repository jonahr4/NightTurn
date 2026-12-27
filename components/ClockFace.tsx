// The running lap on the timer, in the face picked in Settings, Appearance. Every face is handed
// the same seconds and writes them the same way; only the drawing around the number differs.
import { StyleSheet, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import { clock, spoken } from '../lib/format';
import { useStore } from '../lib/store';
import type { ClockFaceName } from '../lib/types';
import { CHROME_SCALE, space, useColors, type Colors } from '../theme';
import { Text } from './Text';

/** How far round the ring (or along the bar) the lap is: 0 to 1, and full from the time to beat on. */
export const lapShare = (seconds: number, budget: number | null) => (budget ? Math.min(1, Math.max(0, seconds / budget)) : 0);

/**
 * How wide the ring can be. The timer never scrolls, so the ring takes the height left once the
 * rest of the screen has its own, less a lap and a half so the newest lap stays in view.
 */
export function ringSize(face: 'dial' | 'hybrid', room: { height: number; top: number; bottom: number; fontScale: number; compact: boolean }) {
  const rest = room.compact ? 471 : 531;
  const largerText = (Math.min(Math.max(room.fontScale, 1), CHROME_SCALE) - 1) * 130;
  const marginLine = face === 'hybrid' ? 23 : 0;
  return Math.round(Math.min(300, Math.max(120, room.height - room.top - room.bottom - rest - largerText - marginLine)));
}

/**
 * How wide a time is, in ems, at the widest of the fonts on offer. Counted by character, so the
 * figures step down once, at an hour, and never jitter. It counts 9:59 as wide as 10:00.
 */
export function timeEms(text: string, mono: boolean) {
  const colons = text.length > 5 ? 2 : 1;
  const digits = Math.max(5, text.length) - colons;
  return digits * 0.62 + colons * (mono ? 0.62 : 0.32);
}

type Props = {
  face: ClockFaceName;
  seconds: number;
  /** Seconds to beat on this lap; null with no pace on record. */
  budget: number | null;
  running: boolean;
  margin: string;
  marginTone: keyof Colors;
  compact: boolean;
  /** The ring's width. Original has no ring. */
  size: number;
};

export function ClockFace({ face, seconds, budget, running, margin, marginTone, compact, size }: Props) {
  const c = useColors();
  const mono = useStore((s) => s.lib.settings.font === 'mono');
  const share = lapShare(seconds, budget);
  const fill = budget && seconds > budget ? c.bad : c.good;
  const time = {
    variant: 'timer',
    color: running ? 'ink' : 'dim',
    numberOfLines: 1,
    adjustsFontSizeToFit: true,
    accessibilityRole: 'timer',
  } as const;
  const label = `${running ? 'Current lap' : 'Paused, current lap'} ${spoken(seconds)}`;
  const marginLine = (
    <Text maxFontSizeMultiplier={CHROME_SCALE} variant="label" color={marginTone}>
      {margin}
    </Text>
  );

  if (face === 'original') {
    return (
      <>
        <Text {...time} accessibilityLabel={label} style={[{ alignSelf: 'stretch', textAlign: 'center' }, compact && { fontSize: 68, lineHeight: 78 }]}>
          {clock(seconds)}
        </Text>
        {marginLine}
        <View style={[styles.track, { backgroundColor: c.raised }]} aria-hidden>
          {budget ? <View style={{ height: 4, width: `${share * 100}%`, backgroundColor: fill }} /> : null}
        </View>
      </>
    );
  }

  // Dial is mostly ring; Hybrid is mostly number, with the bar's thin line bent round it.
  const stroke = face === 'dial' ? 14 : 4;
  const r = (size - stroke) / 2;
  const around = 2 * Math.PI * r;
  const inside = size - stroke * 2;
  const text = clock(seconds);
  const fontSize = Math.min(88, Math.floor((inside * (face === 'dial' ? 0.85 : 0.94)) / timeEms(text, mono)));
  return (
    <>
      <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
        {/* Turned so the ring fills clockwise from the top. */}
        <View style={[StyleSheet.absoluteFill, { transform: [{ rotate: '-90deg' }] }]} aria-hidden>
          <Svg width={size} height={size}>
            <Circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={c.raised} strokeWidth={stroke} />
            {share ? <Circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={fill} strokeWidth={stroke} strokeDasharray={[around * share, around]} /> : null}
          </Svg>
        </View>
        {/* The ring sets the room, so larger text cannot push the number through it. */}
        <Text {...time} maxFontSizeMultiplier={1} accessibilityLabel={face === 'dial' ? `${label}. ${margin}` : label} style={{ width: inside * 0.96, textAlign: 'center', fontSize, lineHeight: Math.round(fontSize * 1.14) }}>
          {text}
        </Text>
      </View>
      {face === 'hybrid' ? marginLine : null}
    </>
  );
}

const styles = StyleSheet.create({
  track: { alignSelf: 'stretch', height: 4, borderRadius: 2, overflow: 'hidden', marginTop: space.sm },
});
