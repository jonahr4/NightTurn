import { Stack, useRouter } from 'expo-router';
import { IconButton } from '../components/controls';
import { Wordmark } from '../components/Mark';
import { useColors, useFaces } from '../theme';

/** One header per tab: a serif large title under the wordmark and Settings, or none at all for Tonight, which draws its own. */
export function TabStack({ title }: { title?: string }) {
  const c = useColors();
  const { display } = useFaces();
  const router = useRouter();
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
        headerLeft: () => <Wordmark />,
        unstable_headerLeftItems: () => [{ type: 'custom', element: <Wordmark />, hidesSharedBackground: true }],
        headerRight: () => <IconButton icon="gear" label="Settings" color={c.accent} onPress={() => router.push('/settings')} />,
        contentStyle: { backgroundColor: c.bg },
      }}
    />
  );
}
