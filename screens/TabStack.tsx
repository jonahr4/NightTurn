import { Stack } from 'expo-router';
import { useColors, useFaces } from '../theme';

/** One header per tab: a serif large title, or none at all for Tonight. */
export function TabStack({ title }: { title?: string }) {
  const c = useColors();
  const { display } = useFaces();
  return (
    <Stack
      screenOptions={{
        headerShown: !!title,
        title: title ?? 'Tonight',
        headerLargeTitle: true,
        headerStyle: { backgroundColor: c.bg },
        headerLargeStyle: { backgroundColor: c.bg },
        headerTitleStyle: { fontFamily: display, color: c.ink },
        headerLargeTitleStyle: { fontFamily: display, color: c.ink },
        headerTintColor: c.accent,
        headerShadowVisible: false,
        headerLargeTitleShadowVisible: false,
        contentStyle: { backgroundColor: c.bg },
      }}
    />
  );
}
