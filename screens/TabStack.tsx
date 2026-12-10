import { Stack } from 'expo-router';
import { serif, useColors } from '../theme';

/**
 * One header per tab: a serif large title, or none at all for Tonight.
 *
 * iOS finds the list it collapses the large title against by walking the first
 * child at each level, so a titled tab's screen should be a plain View whose
 * first child is the list (contentInsetAdjustmentBehavior="automatic"), as in
 * Books, History and Discover. The list then insets itself for the header, the
 * tab bar and the home indicator; don't wrap it in a SafeAreaView.
 */
export function TabStack({ title }: { title?: string }) {
  const c = useColors();
  return (
    <Stack
      screenOptions={{
        headerShown: !!title,
        title: title ?? 'Tonight',
        headerLargeTitle: true,
        headerStyle: { backgroundColor: c.bg },
        headerLargeStyle: { backgroundColor: c.bg },
        headerTitleStyle: { fontFamily: serif, color: c.ink },
        headerLargeTitleStyle: { fontFamily: serif, color: c.ink },
        headerTintColor: c.accent,
        headerShadowVisible: false,
        headerLargeTitleShadowVisible: false,
        contentStyle: { backgroundColor: c.bg },
      }}
    />
  );
}
