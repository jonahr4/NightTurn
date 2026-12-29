import { useStore } from '../lib/store';
import type { BaseTheme, Scheme, Settings, ThemeName } from '../lib/types';
import { customPalette, DEFAULT_LOOK } from './custom';
import { facesFor } from './fonts';
import { palettes, type Colors } from './tokens';

export * from './tokens';

let cached: { key: string; colors: Colors } | null = null;
type Look = Pick<Settings, 'theme' | 'custom'>;

/** What the System theme shows for each setting of the device. */
const SYSTEM: Record<Scheme, BaseTheme> = { light: 'paper', dark: 'night' };
/** The theme to draw: the one picked, or for System the one that matches the device. */
export const themeFor = (theme: ThemeName, scheme: Scheme) => (theme === 'system' ? SYSTEM[scheme] ?? 'night' : theme);

/** The colours for a set of settings. Custom looks are built once per change. */
export function colorsFor(s: Look, scheme: Scheme = 'dark'): Colors {
  const theme = themeFor(s.theme, scheme);
  if (theme !== 'custom') return palettes[theme] ?? palettes.night;
  const look = s.custom ?? DEFAULT_LOOK;
  const key = `${look.base}/${look.accent}/${look.text}`;
  if (cached?.key !== key) cached = { key, colors: customPalette(palettes, look) };
  return cached.colors;
}

/** True for a look on a light base. */
export const lightFor = (s: Look, scheme: Scheme) => {
  const theme = themeFor(s.theme, scheme);
  return theme === 'paper' || (theme === 'custom' && s.custom?.base === 'paper');
};

export const useColors = () => {
  // Already resolved, so a change on the device redraws nothing unless the theme is System.
  const theme = useStore((s) => themeFor(s.lib.settings.theme, s.scheme));
  const custom = useStore((s) => s.lib.settings.custom);
  return colorsFor({ theme, custom });
};

/** True when the app is on a light base, so native controls and the keyboard match. */
export const useLight = () => useStore((s) => lightFor(s.lib.settings, s.scheme));

/** The typeface chosen in Settings: `display` for titles and figures, `body` for the rest (absent: system sans). */
export const useFaces = () => facesFor(useStore((s) => s.lib.settings.font));
