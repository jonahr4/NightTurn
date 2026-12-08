// View switchers and add buttons sit just above the tab bar, where the thumb is.
import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { space, useColors } from '../theme';

export function ThumbBar({ children, action }: { children: ReactNode; action?: ReactNode }) {
  const c = useColors();
  return (
    <SafeAreaView edges={['bottom']} style={{ backgroundColor: c.bg, borderTopWidth: StyleSheet.hairlineWidth, borderColor: c.line }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md, paddingHorizontal: space.side, paddingVertical: space.sm, width: '100%', maxWidth: 640, alignSelf: 'center' }}>
        <View style={{ flex: 1 }}>{children}</View>
        {action}
      </View>
    </SafeAreaView>
  );
}
