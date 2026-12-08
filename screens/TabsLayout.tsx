import { NativeTabs } from 'expo-router/unstable-native-tabs';
import { useColors } from '../theme';

const TABS = [
  { name: '(tonight)', label: 'Tonight', sf: 'moon', filled: 'moon.fill', md: 'dark_mode' },
  { name: 'books', label: 'Books', sf: 'books.vertical', filled: 'books.vertical.fill', md: 'menu_book' },
  { name: 'discover', label: 'Discover', sf: 'sparkle.magnifyingglass', filled: 'sparkle.magnifyingglass', md: 'search' },
  { name: 'progress', label: 'Progress', sf: 'chart.bar', filled: 'chart.bar.fill', md: 'bar_chart' },
  { name: 'history', label: 'History', sf: 'clock', filled: 'clock.fill', md: 'history' },
] as const;

export default function TabsLayout() {
  const c = useColors();
  return (
    <NativeTabs tintColor={c.accent} iconColor={{ default: c.dim, selected: c.accent }} labelStyle={{ default: { color: c.dim }, selected: { color: c.accent } }} backgroundColor={c.bg}>
      {TABS.map((t) => (
        <NativeTabs.Trigger key={t.name} name={t.name}>
          <NativeTabs.Trigger.Icon sf={{ default: t.sf, selected: t.filled }} md={t.md} />
          <NativeTabs.Trigger.Label>{t.label}</NativeTabs.Trigger.Label>
        </NativeTabs.Trigger>
      ))}
    </NativeTabs>
  );
}
