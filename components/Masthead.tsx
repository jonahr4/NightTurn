import { useRouter } from 'expo-router';
import type { ReactNode } from 'react';
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { space, TARGET, useColors } from '../theme';
import { IconButton } from './controls';
import { Fade, FADE } from './Fade';
import { Wordmark } from './Mark';
import { Text } from './Text';

/** The wordmark and Settings, pinned above a tab's scrolling content. */
export function TopBar({ extra }: { extra?: ReactNode }) {
  const router = useRouter();
  const c = useColors();
  const insets = useSafeAreaInsets();
  return (
    // The fade is part of this box, and the negative margin lets the content run up under it, so
    // nothing draws outside a view's bounds and the content starts where it did.
    <View pointerEvents="box-none" style={{ zIndex: 1, marginBottom: -FADE }}>
      <View style={{ paddingTop: insets.top + space.md, paddingHorizontal: space.side, backgroundColor: c.bg }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', minHeight: TARGET, width: '100%', maxWidth: 640 - space.side * 2, alignSelf: 'center' }}>
          <Wordmark />
          <View style={{ flexDirection: 'row', alignItems: 'center' }}>
            {extra}
            <IconButton icon="gear" label="Settings" onPress={() => router.push('/settings')} />
          </View>
        </View>
      </View>
      <Fade solid="top" />
    </View>
  );
}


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
