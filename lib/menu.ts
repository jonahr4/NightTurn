// Where a pop-up menu opens, kept pure so it can be tested. The menu hangs under the button that
// opened it, or sits above it when there is more room there, and always stays inside the screen.

export type Box = { x: number; y: number; width: number; height: number };
export type Room = { width: number; height: number; top: number; bottom: number };
export type Placement = { left: number; width: number; top?: number; bottom?: number; maxHeight: number };

export const MENU = { margin: 12, gap: 6, minWidth: 220, maxWidth: 300, row: 44, title: 30, divider: 8, pad: 6 } as const;

/** The height a menu would need with every row showing: rows, group titles and the dividers between groups. */
export function menuHeight(groups: { title?: string; options: unknown[] }[], extraRows = 0): number {
  const rows = groups.reduce((n, g) => n + g.options.length, 0) + extraRows;
  const titles = groups.filter((g) => g.title).length;
  return rows * MENU.row + titles * MENU.title + Math.max(0, groups.length - 1 + (extraRows ? 1 : 0)) * MENU.divider + MENU.pad * 2;
}

/**
 * A narrow button gets a menu starting at its left edge; a full-width row gets one at its right
 * edge, under the value it shows. The menu opens down unless it would not fit and there is more
 * room above. `maxHeight` is what it may use before it scrolls.
 */
export function placeMenu(anchor: Box, room: Room, needed: number): Placement {
  const { margin, gap, minWidth, maxWidth } = MENU;
  const width = Math.min(Math.max(anchor.width, minWidth), maxWidth, room.width - margin * 2);
  const leftEdge = anchor.width > maxWidth ? anchor.x + anchor.width - width : anchor.x;
  const left = Math.min(Math.max(leftEdge, margin), room.width - margin - width);
  const below = room.height - room.bottom - margin - (anchor.y + anchor.height + gap);
  const above = anchor.y - gap - margin - room.top;
  if (needed <= below || below >= above) return { left, width, top: anchor.y + anchor.height + gap, maxHeight: Math.max(below, MENU.row * 2) };
  return { left, width, bottom: room.height - anchor.y + gap, maxHeight: above };
}
