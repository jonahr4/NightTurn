import { useStore } from '../lib/store';
import { palettes } from './tokens';

export * from './tokens';
export const useColors = () => palettes[useStore((s) => s.lib.settings.theme)] ?? palettes.night;
