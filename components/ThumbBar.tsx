// View switchers and add buttons sit just above the tab bar, where the thumb is.
import { GlassView, isLiquidGlassAvailable } from 'expo-glass-effect';
import type { ReactNode } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { space, TARGET, useColors, useLight } from '../theme';

/** iOS 26 and later: the bar floats over the page on liquid glass, like the tab bar under it. */
export const GLASS = Platform.OS === 'ios' && isLiquidGlassAvailable();
const INSET = 4;
const BAR = TARGET + INSET * 2 + space.sm * 2;

/** Room a screen leaves under its last item so it clears a floating ThumbBar (none when the bar sits in the flow). */
export function useThumbRoom() {
  const insets = useSafeAreaInsets();
  return GLASS ? insets.bottom + BAR : 0;
}

export function ThumbBar({ children, action }: { children: ReactNode; action?: ReactNode }) {
  const c = useColors();
  const light = useLight();
  if (GLASS) {
    return (
      <SafeAreaView edges={['bottom']} pointerEvents="box-none" style={styles.float}>
        <View pointerEvents="box-none" style={styles.row}>
          <GlassView colorScheme={light ? 'light' : 'dark'} style={{ flex: 1, padding: INSET, borderRadius: TARGET / 2 + INSET }}>
            {children}
          </GlassView>
          {action}
        </View>
      </SafeAreaView>
    );
  }
  return (
    <SafeAreaView edges={['bottom']} style={{ backgroundColor: c.bg, borderTopWidth: StyleSheet.hairlineWidth, borderColor: c.line }}>
      <View style={styles.row}>
        <View style={{ flex: 1 }}>{children}</View>
        {action}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  float: { position: 'absolute', left: 0, right: 0, bottom: 0 },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingHorizontal: space.side, paddingVertical: space.sm, width: '100%', maxWidth: 640, alignSelf: 'center' },
});
