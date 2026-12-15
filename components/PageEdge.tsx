// Progress drawn as the fore-edge of a book: a hairline for every few pages, the pages already
// read pressed together in ink, and an orange ribbon marking where you are. The web app's bar,
// redrawn natively.
import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Polygon, Rect } from 'react-native-svg';
import { useColors } from '../theme';

const STEP = 4;
const HEIGHT = 18;
const RIBBON = { width: 7, height: 30, over: 4 };

export function PageEdge({ page, total, label }: { page: number; total: number; label: string }) {
  const c = useColors();
  const [width, setWidth] = useState(0);
  const share = total > 0 ? Math.max(0, Math.min(1, page / total)) : 0;
  const read = Math.round(width * share);
  const ticks = Math.floor(width / STEP);
  const x = Math.max(RIBBON.width / 2, Math.min(width - RIBBON.width / 2, read));
  const top = 0;
  const h = RIBBON.height;
  return (
    <View
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={label}
      accessibilityValue={{ min: 0, max: total, now: page, text: `Page ${page} of ${total}` }}
      onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
      style={{ height: RIBBON.height, justifyContent: 'center' }}
    >
      {width ? (
        <Svg width={width} height={RIBBON.height}>
          {Array.from({ length: ticks }, (_, i) => {
            const at = i * STEP;
            const y = (RIBBON.height - HEIGHT) / 2;
            return at < read ? (
              <Rect key={i} x={at} y={y} width={STEP} height={HEIGHT} fill={c.ink} opacity={0.55} />
            ) : (
              <Rect key={i} x={at} y={y} width={1} height={HEIGHT} fill={c.line} />
            );
          })}
          {Array.from({ length: Math.ceil(read / STEP) }, (_, i) => (
            <Rect key={`d${i}`} x={i * STEP} y={(RIBBON.height - HEIGHT) / 2} width={2} height={HEIGHT} fill={c.ink} />
          ))}
          {share > 0 ? (
            <Polygon
              points={`${x - RIBBON.width / 2},${top} ${x + RIBBON.width / 2},${top} ${x + RIBBON.width / 2},${h} ${x},${h * 0.8} ${x - RIBBON.width / 2},${h}`}
              fill={c.accent}
            />
          ) : null}
        </Svg>
      ) : null}
    </View>
  );
}
