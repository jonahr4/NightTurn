// All colour, type, spacing and shape values. See docs/design.md.
import { Platform, type TextStyle } from 'react-native';
import type { BaseTheme } from '../lib/types';

export type Colors = {
  bg: string; surface: string; raised: string; line: string; ink: string; dim: string;
  accent: string; onAccent: string; good: string; bad: string;
  /** The columns of a chart that are not the one picked out in the accent. */
  bar: string;
};

export const palettes: Record<BaseTheme, Colors> = {
  night: { bg: '#151310', surface: '#1E1B17', raised: '#2A2621', line: '#38322B', ink: '#F6F0E2', dim: '#ADA392', accent: '#E9912D', onAccent: '#1C1004', good: '#7CCF95', bad: '#FF8670', bar: '#2A2621' },
  ember: { bg: '#000000', surface: '#0F0A06', raised: '#1B120A', line: '#2E1E12', ink: '#E3B98D', dim: '#A07E5D', accent: '#D07A24', onAccent: '#140800', good: '#A6B95C', bad: '#E5654F', bar: '#1B120A' },
  paper: { bg: '#F4EFE4', surface: '#FCF9F2', raised: '#EAE3D3', line: '#D8CEBA', ink: '#221D16', dim: '#655C4D', accent: '#8F4F00', onAccent: '#FFF8EC', good: '#17693A', bad: '#AD3020', bar: '#CFC1A5' },
};

/** Cloth colours for books without a cover. */
export const cloth = ['#5C2E2A', '#2F4638', '#2C3A55', '#5A4423', '#43304F', '#26494B'];
export const clothInk = '#F6F0E2';

export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32, xxxl: 48, side: 20 } as const;
// Boxes are round, like Discover's search field: controls, panels and actions share one 20 point corner.
export const radius = { cover: 4, spine: 2, control: 20, panel: 20, action: 20, menu: 20 } as const;
export const TARGET = 44;

export const serif = Platform.select({ ios: 'ui-serif', android: 'serif', default: 'ui-serif, "New York", "Iowan Old Style", Georgia, serif' });
const tabular: TextStyle = { fontVariant: ['tabular-nums', 'lining-nums'] };

export const type = {
  timer: { fontFamily: serif, fontSize: 88, lineHeight: 100, fontWeight: '500', ...tabular },
  display: { fontFamily: serif, fontSize: 44, lineHeight: 52, fontWeight: '500', ...tabular },
  figure: { fontFamily: serif, fontSize: 30, lineHeight: 36, fontWeight: '500', ...tabular },
  title: { fontFamily: serif, fontSize: 22, lineHeight: 28, fontWeight: '500' },
  heading: { fontFamily: serif, fontSize: 18, lineHeight: 24, fontWeight: '500' },
  body: { fontSize: 16, lineHeight: 23 },
  label: { fontSize: 14, lineHeight: 19, fontWeight: '500' },
  caption: { fontSize: 13, lineHeight: 18 },
} satisfies Record<string, TextStyle>;

/** Dynamic Type: large display text is capped, reading text is not. */
export const maxScale: Partial<Record<keyof typeof type, number>> = { timer: 1.15, display: 1.3, figure: 1.3, title: 1.6, heading: 1.8 };
export const CHROME_SCALE = 1.4;
