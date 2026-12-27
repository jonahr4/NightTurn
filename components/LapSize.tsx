import { useState } from 'react';
import { View } from 'react-native';
import { changeLapPercent, changeLapSize } from '../lib/actions';
import { useStore } from '../lib/store';
import * as T from '../lib/timer';
import { DEFAULT_LAP_PERCENT, LAP_PERCENTS, lapChoices, type LapUnit } from '../lib/types';
import { CHROME_SCALE, space } from '../theme';
import { Segments } from './controls';
import { Text } from './Text';

/** On the timer: pages or percent, and how much a lap is, from the next lap on. */
export function LapSize({ live, total }: { live: T.Live; total: number }) {
  // How often percent laps were asked for on a book with no page count. It says why not, and redraws
  // the switch, since the native one moves to the side tapped by itself.
  const [refused, setRefused] = useState(0);
  const lastPercent = useStore((s) => s.lib.settings.lap_percent) ?? DEFAULT_LAP_PERCENT;
  const percent = T.inPercent(live, total);
  const sizes = lapChoices(live.lapPages);
  const measureIn = (unit: LapUnit) => {
    if (unit === 'percent' && !total) return setRefused(refused + 1);
    changeLapPercent(unit === 'percent' ? lastPercent : null);
  };
  return (
    <View style={{ gap: space.xs }}>
      <View style={{ flexDirection: 'row', gap: space.sm }}>
        <View style={{ width: 112 }}>
          <Segments key={refused} label="Measure laps in" options={[['page', 'Pages'], ['percent', '%']]} value={percent ? 'percent' : 'page'} onChange={measureIn} />
        </View>
        <View style={{ flex: 1 }}>
          {percent ? (
            <Segments key="percent" label="Percent per lap" options={LAP_PERCENTS.map((n) => [n, `${n}%`])} value={live.lapPercent!} onChange={changeLapPercent} />
          ) : (
            <Segments key="pages" label="Pages per lap" options={sizes.map((n) => [n, sizes.length > 3 ? String(n) : `${n} pages`])} value={live.lapPages} onChange={changeLapSize} />
          )}
        </View>
      </View>
      {refused && !total ? (
        <Text maxFontSizeMultiplier={CHROME_SCALE} variant="caption" accessibilityLiveRegion="polite">
          Percent laps need a page count. Laps stay in pages.
        </Text>
      ) : null}
    </View>
  );
}
