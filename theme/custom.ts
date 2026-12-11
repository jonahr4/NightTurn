// The Custom appearance: one of the three bases, with a chosen accent and text strength.
// Every combination is checked for contrast in tests/custom-theme.test.ts.
import type { AccentName, BaseTheme, CustomLook, TextStrength } from '../lib/types';
import type { Colors } from './tokens';

export const BASES: BaseTheme[] = ['night', 'ember', 'paper'];
export const ACCENTS: AccentName[] = ['orange', 'amber', 'rose', 'sage', 'blue', 'violet'];
export const STRENGTHS: TextStrength[] = ['soft', 'standard', 'bright'];
export const DEFAULT_LOOK: CustomLook = { base: 'night', accent: 'orange', text: 'standard' };

const ACCENT: Record<AccentName, { night: string; ember: string; paper: string }> = {
  orange: { night: '#E9912D', ember: '#D07A24', paper: '#8F4F00' },
  amber: { night: '#E8B23A', ember: '#D9A030', paper: '#765300' },
  rose: { night: '#F08A7A', ember: '#E0705E', paper: '#A3352A' },
  sage: { night: '#8CC79A', ember: '#9DB866', paper: '#2F6B3F' },
  blue: { night: '#86B6E8', ember: '#7FA6CC', paper: '#2D5C8F' },
  violet: { night: '#BBA3EA', ember: '#B394D6', paper: '#5E4596' },
};

export const INK: Record<BaseTheme, Record<TextStrength, string>> = {
  // The three steps are spread so the difference is plain at a glance; each stays above 7:1 on its base.
  night: { soft: '#BDB3A1', standard: '#F6F0E2', bright: '#FFFFFF' },
  ember: { soft: '#B3926B', standard: '#E3B98D', bright: '#FFE0BC' },
  paper: { soft: '#524838', standard: '#221D16', bright: '#000000' },
};

export const isLook = (v: any): v is CustomLook => !!v && BASES.includes(v.base) && ACCENTS.includes(v.accent) && STRENGTHS.includes(v.text);

export function customPalette(base: Record<BaseTheme, Colors>, look: CustomLook): Colors {
  const b = base[look.base];
  return { ...b, ink: INK[look.base][look.text], accent: ACCENT[look.accent][look.base], onAccent: b.onAccent };
}

/** WCAG contrast ratio between two #RRGGBB colours. */
export function contrast(a: string, b: string) {
  const lum = (hex: string) => {
    const [r, g, bl] = [1, 3, 5].map((i) => {
      const v = parseInt(hex.slice(i, i + 2), 16) / 255;
      return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * bl;
  };
  const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m);
  return (x + 0.05) / (y + 0.05);
}
