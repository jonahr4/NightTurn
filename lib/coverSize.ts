// Cover sizing. Every cover is one fixed 2:3 box, whatever the artwork's own shape;
// the artwork is cropped to fill it (contentFit "cover"), never stretched.
export const COVER_RATIO = 1.5;
/** Width of a cover in a picker grid. The current choice is not drawn smaller. */
export const PICKER_COVER_WIDTH = 92;
/** Outline around a picker cover: always reserved, only coloured for the current one. */
export const PICKER_OUTLINE = 2;
export const PICKER_PAD = 2;

export function coverHeight(width: number): number {
  return Math.round(width * COVER_RATIO);
}

/** Outer size of a picker cell's artwork, identical for current and other covers. */
export function pickerCoverBox(): { width: number; height: number } {
  const inset = 2 * (PICKER_OUTLINE + PICKER_PAD);
  return { width: PICKER_COVER_WIDTH + inset, height: coverHeight(PICKER_COVER_WIDTH) + inset };
}
