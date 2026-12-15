import { useRouter } from 'expo-router';
import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { space, TARGET, useColors } from '../theme';
import { IconButton } from './controls';
import { Wordmark } from './Mark';
import { Text } from './Text';

/** The wordmark and Settings, pinned above a tab's scrolling content. */
export function TopBar({ extra }: { extra?: ReactNode }) {
  const router = useRouter();
  const c = useColors();
  const insets = useSafeAreaInsets();
  return (
    <View style={{ paddingTop: insets.top + space.md, paddingHorizontal: space.side, backgroundColor: c.bg, zIndex: 1 }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', minHeight: TARGET, width: '100%', maxWidth: 640 - space.side * 2, alignSelf: 'center' }}>
        <Wordmark />
        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
          {extra}
          <IconButton icon="gear" label="Settings" onPress={() => router.push('/settings')} />
        </View>
      </View>
      <View pointerEvents="none" style={styles.fade}>
        {BANDS.map((opacity) => (
          <View key={opacity} style={{ height: FADE / BANDS.length, backgroundColor: c.bg, opacity }} />
        ))}
      </View>
    </View>
  );
}

/** How far the bar dissolves into the page below it. It hangs over the content, so spacing is unchanged. */
const FADE = 20;
/** Plain views stepping from the page colour to clear: a gradient with no SVG and no extra package. */
const BANDS = [0.9, 0.75, 0.6, 0.47, 0.35, 0.25, 0.16, 0.09, 0.04, 0.01];
const styles = StyleSheet.create({ fade: { position: 'absolute', left: 0, right: 0, top: '100%' } });

/** The first thing in a tab's scroll: a small label over the big serif title. */
export function PageTitle({ label, title }: { label: string; title: string }) {
  return (
    <View>
      <Text variant="label">{label}</Text>
      <Text variant="display" accessibilityRole="header">
        {title}
      </Text>
    </View>
  );
}
