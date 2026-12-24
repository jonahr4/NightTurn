// Where a pop-up menu opens, kept pure so it can be tested. The menu hangs under the button that
// opened it, or sits above it when there is more room there, and always stays inside the screen.

export type Box = { x: number; y: number; width: number; height: number };
export type Room = { width: number; height: number; top: number; bottom: number };
export type Placement = { left: number; width: number; top?: number; bottom?: number; maxHeight: number };

/** `heading` is the long-press menu's title block (the book's title over its author); `lift` is how far the lifted item's card reaches past it. */
export const MENU = { margin: 12, gap: 6, minWidth: 220, holdWidth: 270, maxWidth: 300, row: 44, title: 30, heading: 64, divider: 8, pad: 6, lift: 8 } as const;

/**
 * The height a menu would need with every row showing: rows, group titles and the dividers between
 * groups. `extraRows` are the commands under the choices; `heading` is the title block over the
 * whole menu (the book a long press opened it on: its title and author), with a divider under it.
 */
export function menuHeight(groups: { title?: string; options: unknown[] }[], extraRows = 0, heading = false): number {
  const rows = groups.reduce((n, g) => n + g.options.length, 0) + extraRows;
  const titles = groups.filter((g) => g.title).length;
  const sections = groups.length + (extraRows ? 1 : 0) + (heading ? 1 : 0);
  return rows * MENU.row + titles * MENU.title + (heading ? MENU.heading : 0) + Math.max(0, sections - 1) * MENU.divider + MENU.pad * 2;
}

/**
 * A narrow button gets a menu starting at its left edge; a full-width row gets one at its right
 * edge, under the value it shows, unless `from` is 'left' (the pick-one buttons, whose value is
 * left-aligned, so their menu hangs from the left edge too). The menu opens down unless it would not fit and there is more
 * room above. `maxHeight` is what it may use before it scrolls. A long-press menu asks for a wider
 * `minWidth`, so its commands fit on one line even over a narrow cover.
 */
export function placeMenu(anchor: Box, room: Room, needed: number, minWidth: number = MENU.minWidth, from: 'auto' | 'left' = 'auto'): Placement {
  const { margin, gap, maxWidth } = MENU;
  const width = Math.min(Math.max(anchor.width, minWidth), maxWidth, room.width - margin * 2);
  const leftEdge = from === 'auto' && anchor.width > maxWidth ? anchor.x + anchor.width - width : anchor.x;
  const left = Math.min(Math.max(leftEdge, margin), room.width - margin - width);
  const below = room.height - room.bottom - margin - (anchor.y + anchor.height + gap);
  const above = anchor.y - gap - margin - room.top;
  if (needed <= below || below >= above) return { left, width, top: anchor.y + anchor.height + gap, maxHeight: Math.max(below, MENU.row * 2) };
  return { left, width, bottom: room.height - anchor.y + gap, maxHeight: above };
}
