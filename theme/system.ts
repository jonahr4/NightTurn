// The link between the app's theme and the device's Light or Dark Mode.
import { Appearance, Platform } from 'react-native';
import { useStore } from '../lib/store';
import type { ThemeName } from '../lib/types';

/** Keep the store's `scheme` level with the device. Returns the way to stop. */
export function watchScheme() {
  const keep = (scheme: unknown) => useStore.setState({ scheme: scheme === 'light' ? 'light' : 'dark' });
  keep(Appearance.getColorScheme());
  const sub = Appearance.addChangeListener(({ colorScheme }) => keep(colorScheme));
  return () => sub.remove();
}

/**
 * Native controls (tab bar, pickers, alerts, keyboard) follow the theme picked in the app. System has to
 * let go of that hold: while it is set, the device's own Light or Dark Mode is never reported.
 */
export function holdScheme(theme: ThemeName, light: boolean) {
  if (Platform.OS === 'web') return;
  Appearance.setColorScheme(theme === 'system' ? 'auto' : light ? 'light' : 'dark');
}
