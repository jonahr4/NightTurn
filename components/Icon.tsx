// One icon family: SF Symbols, with the matching Material Symbol elsewhere.
import { SymbolView, type SymbolViewProps } from 'expo-symbols';
import { useColors } from '../theme';

const ICONS = {
  play: ['play.fill', 'play_arrow'],
  pause: ['pause.fill', 'pause'],
  stop: ['stop.fill', 'stop'],
  undo: ['arrow.uturn.backward', 'undo'],
  note: ['square.and.pencil', 'edit_note'],
  pencil: ['pencil', 'edit'],
  trash: ['trash', 'delete'],
  restart: ['arrow.counterclockwise', 'restart_alt'],
  down: ['chevron.down', 'keyboard_arrow_down'],
  updown: ['chevron.up.chevron.down', 'unfold_more'],
  up: ['chevron.up', 'keyboard_arrow_up'],
  chevron: ['chevron.right', 'chevron_right'],
  back: ['chevron.left', 'chevron_left'],
  close: ['xmark', 'close'],
  plus: ['plus', 'add'],
  gear: ['gearshape', 'settings'],
  star: ['star.fill', 'star'],
  starOutline: ['star', 'star_outline'],
  search: ['magnifyingglass', 'search'],
  check: ['checkmark', 'check'],
  share: ['square.and.arrow.up', 'share'],
  import: ['square.and.arrow.down', 'download'],
  external: ['arrow.up.right', 'north_east'],
  asterisk: ['asterisk', 'emergency'],
  medal: ['medal.fill', 'military_tech'],
  timer: ['stopwatch', 'timer'],
  barcode: ['barcode.viewfinder', 'barcode_scanner'],
  grid: ['square.grid.3x2', 'grid_view'],
  list: ['list.bullet', 'view_list'],
  pages: ['book.pages', 'auto_stories'],
  moon: ['moon.stars.fill', 'bedtime'],
  seal: ['checkmark.seal.fill', 'verified'],
  alert: ['exclamationmark', 'priority_high'],
  sparkles: ['sparkles', 'auto_awesome'],
} as const;

export type IconName = keyof typeof ICONS;

export function Icon({ name, size = 20, color, weight = 'medium' }: { name: IconName; size?: number; color?: string; weight?: 'regular' | 'medium' | 'semibold' | 'bold' }) {
  const colors = useColors();
  const [ios, other] = ICONS[name];
  return <SymbolView name={{ ios, android: other, web: other } as SymbolViewProps['name']} size={size} weight={weight} tintColor={color ?? colors.ink} />;
}
