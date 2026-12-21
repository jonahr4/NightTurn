// Books read side by side, as cards you swipe between, with a dot for each book underneath.
// The card in view is the one the rest of the page talks about.
import { useRef, useState, type ComponentRef, type ReactNode } from 'react';
import { ScrollView, View, type NativeScrollEvent, type NativeSyntheticEvent } from 'react-native';
import { haptic } from '../lib/haptics';
import { space, useColors } from '../theme';
import { Press } from './Press';

/** Which card a scroll offset lands on. */
export const cardAt = (x: number, step: number, count: number) => (step > 0 ? Math.max(0, Math.min(count - 1, Math.round(x / step))) : 0);

const PEEK = 28;

export function BookCards<T>({ items, index, onIndex, render, label }: { items: T[]; index: number; onIndex: (i: number) => void; render: (item: T, i: number) => ReactNode; label: (item: T) => string }) {
  const c = useColors();
  const ref = useRef<ComponentRef<typeof ScrollView>>(null);
  const [width, setWidth] = useState(0);
  // Each card leaves the next one peeking in at the edge, so it reads as "there is more this way".
  const card = Math.max(0, width - PEEK);
  const step = card + space.md;

  const onScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const i = cardAt(e.nativeEvent.contentOffset.x, step, items.length);
    if (i !== index) {
      haptic.select();
      onIndex(i);
    }
  };
  const go = (i: number) => {
    ref.current?.scrollTo({ x: i * step, animated: true });
    onIndex(i);
  };

  return (
    <View style={{ gap: space.md }} onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
      {width ? (
        <ScrollView
          ref={ref}
          horizontal
          showsHorizontalScrollIndicator={false}
          snapToInterval={step}
          decelerationRate="fast"
          disableIntervalMomentum
          onScroll={onScroll}
          scrollEventThrottle={32}
          // The cards run to the screen edge on the right, so the peek is visible; the first starts at the margin.
          style={{ marginRight: -space.side }}
          contentContainerStyle={{ gap: space.md, paddingRight: space.side + PEEK }}
        >
          {items.map((item, i) => (
            <View key={i} style={{ width: card }}>
              {render(item, i)}
            </View>
          ))}
        </ScrollView>
      ) : null}
      <View style={{ flexDirection: 'row', justifyContent: 'center', gap: space.sm }} accessibilityRole="tablist">
        {items.map((item, i) => (
          <Press
            key={i}
            accessibilityRole="tab"
            accessibilityLabel={`${label(item)}, ${i + 1} of ${items.length}`}
            accessibilityState={{ selected: i === index }}
            onPress={() => go(i)}
            hitSlop={8}
            style={{ minWidth: 0, minHeight: 20, alignItems: 'center', justifyContent: 'center' }}
          >
            <View style={{ width: i === index ? 18 : 7, height: 7, borderRadius: 4, backgroundColor: i === index ? c.accent : c.line }} />
          </Press>
        ))}
      </View>
    </View>
  );
}
