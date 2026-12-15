import { useRouter } from 'expo-router';
import { useId, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { space, TARGET, useColors } from '../theme';
import { IconButton } from './controls';
import { Wordmark } from './Mark';
import { Text } from './Text';

/** The wordmark and Settings, pinned above a tab's scrolling content. */
export function TopBar({ extra }: { extra?: ReactNode }) {
  const router = useRouter();
  const c = useColors();
  const insets = useSafeAreaInsets();
  // Every tab keeps its bar mounted, so each gradient needs its own id.
  const fade = `fade${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  return (
    <View style={{ paddingTop: insets.top + space.md, paddingHorizontal: space.side, backgroundColor: c.bg, zIndex: 1 }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', minHeight: TARGET, width: '100%', maxWidth: 640 - space.side * 2, alignSelf: 'center' }}>
        <Wordmark />
        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
          {extra}
          <IconButton icon="gear" label="Settings" onPress={() => router.push('/settings')} />
        </View>
      </View>
      <Svg pointerEvents="none" width="100%" height={FADE} style={styles.fade}>
        <Defs>
          <LinearGradient id={fade} x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={c.bg} stopOpacity={1} />
            <Stop offset="1" stopColor={c.bg} stopOpacity={0} />
          </LinearGradient>
        </Defs>
        <Rect width="100%" height={FADE} fill={`url(#${fade})`} />
      </Svg>
    </View>
  );
}

/** How far the bar dissolves into the page below it. It hangs over the content, so spacing is unchanged. */
const FADE = 20;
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
