// The year's shelf: one spine per book of the yearly goal (or of the benchmark year, if one is
// set). Finished books light up; the ones in hand are filling. The signature of the app.
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import Animated, { FadeIn, ReduceMotion } from 'react-native-reanimated';
import type { comeback } from '../lib/trends';
import { BOOKS_GOAL_MAX } from '../lib/types';
import { radius, space, useColors } from '../theme';
import { Press } from './Press';

const PER_ROW = 17;
// Heights and thicknesses vary like a real shelf, but are fixed by position.
const HEIGHTS = [52, 58, 48, 60, 54, 46, 56, 50, 59, 47, 55, 52, 60, 49, 57, 53, 51];

export function Spines({ data, slots: wanted }: { data: ReturnType<typeof comeback>; slots: number }) {
  const c = useColors();
  const router = useRouter();
  const [width, setWidth] = useState(0);
  const slots = Math.max(Math.min(BOOKS_GOAL_MAX, wanted), data.finished.length);
  const gap = 4;
  const spine = Math.floor((width - gap * (PER_ROW - 1)) / PER_ROW);
  const reading = data.reading.slice(0, Math.max(0, slots - data.finished.length));
  const rows = Math.ceil(slots / PER_ROW);

  return (
    <View onLayout={(e) => setWidth(e.nativeEvent.layout.width)} style={{ gap: space.sm }} accessibilityLabel={`${data.finished.length} of ${wanted} books finished in ${data.year}`}>
      {width
        ? Array.from({ length: rows }, (_, r) => (
            <View key={r} style={{ flexDirection: 'row', alignItems: 'flex-end', gap, height: 62, borderBottomWidth: 2, borderColor: c.line }}>
              {Array.from({ length: Math.min(PER_ROW, slots - r * PER_ROW) }, (_, k) => {
                const i = r * PER_ROW + k;
                const done = data.finished[i];
                const open = done ? undefined : reading[i - data.finished.length];
                const height = HEIGHTS[(i * 7) % HEIGHTS.length];
                const frame = { width: spine, height, borderRadius: radius.spine, overflow: 'hidden' as const, justifyContent: 'flex-end' as const };
                if (!done && !open) return <View key={i} style={[frame, { borderWidth: 1, borderColor: c.line }]} />;
                const book = done ?? open!.book;
                return (
                  <Press
                    key={i}
                    accessibilityLabel={done ? `Finished: ${book.title}` : `Reading: ${book.title}, ${open!.percent} percent`}
                    onPress={() => router.push(`/book/${book.id}`)}
                    hitSlop={{ top: 4, bottom: 4, left: 2, right: 2 }}
                    style={{ minWidth: spine, minHeight: height }}
                  >
                    <Animated.View entering={FadeIn.delay(i * 40).reduceMotion(ReduceMotion.System)} style={[frame, done ? { backgroundColor: c.accent } : { borderWidth: 1, borderColor: c.accent }]}>
                      {open ? <View style={{ height: `${Math.max(4, open.percent)}%`, backgroundColor: c.accent, opacity: 0.6 }} /> : null}
                    </Animated.View>
                  </Press>
                );
              })}
            </View>
          ))
        : null}
    </View>
  );
}
