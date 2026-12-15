// View switchers and add buttons sit just above the tab bar, where the thumb is.
import { GlassView } from 'expo-glass-effect';
import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { space, TARGET, useColors, useLight } from '../theme';
import { IconButton } from './controls';
import { Fade, FADE } from './Fade';
import { GLASS } from './glass';
import type { IconName } from './Icon';

/** The floating tab bar's inset from the screen edge, so the bar above it is the same width. */
const TAB_INSET = 26;
const BAR = TARGET + space.sm * 2;

/** Room a screen leaves under its last item so it clears a floating ThumbBar (none when the bar sits in the flow). */
export function useThumbRoom() {
  const insets = useSafeAreaInsets();
  return GLASS ? insets.bottom + BAR : 0;
}

type Action = { icon: IconName; label: string; onPress: () => void };

/**
 * Pinned to the bottom over the page: solid page colour from `low` points into the bar down past the
 * tab bar, and a fade of `fade` points just above that. Everything stays inside this view's bounds.
 */
export function Floating({ children, fade, low, onLayout }: { children: ReactNode; fade: number; low: number; onLayout?: (height: number) => void }) {
  const c = useColors();
  const above = Math.max(0, fade - low);
  return (
    <View pointerEvents="box-none" style={styles.float} onLayout={onLayout ? (e) => onLayout(e.nativeEvent.layout.height) : undefined}>
      <View pointerEvents="none" style={{ position: 'absolute', left: 0, right: 0, bottom: 0, top: above + low, backgroundColor: c.bg }} />
      <Fade solid="bottom" height={fade} style={{ position: 'absolute', left: 0, right: 0, top: above + low - fade }} />
      <View pointerEvents="none" style={{ height: above }} />
      <SafeAreaView edges={['bottom']} pointerEvents="box-none">
        {children}
      </SafeAreaView>
    </View>
  );
}

/** Where a tab has no bar of its own: a strip of page colour just above the tab bar and a short fade. */
export const FLOOR = space.md;
export function TabFloor() {
  return (
    <Floating fade={18} low={0}>
      <View pointerEvents="none" style={{ height: FLOOR }} />
    </Floating>
  );
}

export function ThumbBar({ children, action }: { children: ReactNode; action?: Action }) {
  const c = useColors();
  const light = useLight();
  if (GLASS) {
    return (
      <Floating fade={FADE} low={space.sm}>
        <View pointerEvents="box-none" style={[styles.row, { paddingHorizontal: TAB_INSET }]}>
          <View style={{ flex: 1 }}>{children}</View>
          {action ? (
            <GlassView isInteractive colorScheme={light ? 'light' : 'dark'} style={{ width: TARGET, height: TARGET, borderRadius: TARGET / 2, alignItems: 'center', justifyContent: 'center' }}>
              <IconButton icon={action.icon} label={action.label} color={c.accent} onPress={action.onPress} />
            </GlassView>
          ) : null}
        </View>
      </Floating>
    );
  }
  return (
    <SafeAreaView edges={['bottom']} style={{ backgroundColor: c.bg, borderTopWidth: StyleSheet.hairlineWidth, borderColor: c.line }}>
      <View style={[styles.row, { paddingHorizontal: space.side }]}>
        <View style={{ flex: 1 }}>{children}</View>
        {action ? <IconButton icon={action.icon} label={action.label} filled color={c.accent} onPress={action.onPress} /> : null}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  float: { position: 'absolute', left: 0, right: 0, bottom: 0 },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: space.sm, width: '100%', maxWidth: 640, alignSelf: 'center' },
});
