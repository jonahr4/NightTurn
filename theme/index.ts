import { useStore } from '../lib/store';
import type { Settings } from '../lib/types';
import { customPalette, DEFAULT_LOOK } from './custom';
import { facesFor } from './fonts';
import { palettes, type Colors } from './tokens';

export * from './tokens';

let cached: { key: string; colors: Colors } | null = null;
/** The colours for a set of settings. Custom looks are built once per change. */
export function colorsFor(s: Pick<Settings, 'theme' | 'custom'>): Colors {
  if (s.theme !== 'custom') return palettes[s.theme] ?? palettes.night;
  const look = s.custom ?? DEFAULT_LOOK;
  const key = `${look.base}/${look.accent}/${look.text}`;
  if (cached?.key !== key) cached = { key, colors: customPalette(palettes, look) };
  return cached.colors;
}

export const useColors = () => {
  const theme = useStore((s) => s.lib.settings.theme);
  const custom = useStore((s) => s.lib.settings.custom);
  return colorsFor({ theme, custom });
};

/** True when the app is on a light base, so native controls and the keyboard match. */
export const useLight = () => useStore((s) => s.lib.settings.theme === 'paper' || (s.lib.settings.theme === 'custom' && s.lib.settings.custom?.base === 'paper'));

/** The typeface chosen in Settings: `display` for titles and figures, `body` for the rest (absent: system sans). */
export const useFaces = () => facesFor(useStore((s) => s.lib.settings.font));
