import { Stack } from 'expo-router';
import { serif, useColors } from '../theme';

/** One header per tab: a serif large title, or none at all for Tonight. */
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
