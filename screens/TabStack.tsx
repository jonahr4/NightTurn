import { Stack } from 'expo-router';
import { useColors } from '../theme';

/**
 * The stack inside each of the five tabs (app/(tabs)/<tab>/_layout.tsx all export this one).
 * Tabs draw their own masthead (components/Masthead), so the native header stays hidden.
 */
export function TabStack() {
  const c = useColors();
  return <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: c.bg } }} />;
}
