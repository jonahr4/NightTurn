import { describe, expect, it } from '@jest/globals';
import { COVER_RATIO, PICKER_COVER_WIDTH, coverHeight, pickerCoverBox } from '../lib/coverSize';

describe('cover sizing', () => {
  it('gives every cover of a width the same 2:3 height', () => {
    expect(coverHeight(92)).toBe(138);
    expect(coverHeight(40)).toBe(60);
    expect(coverHeight(PICKER_COVER_WIDTH)).toBe(Math.round(PICKER_COVER_WIDTH * COVER_RATIO));
  });
  it('picker cell box is one size, so the current cover is not smaller', () => {
    const a = pickerCoverBox();
    const b = pickerCoverBox();
    expect(a).toEqual(b);
    expect(a.height).toBe(138 + 8);
    expect(a.width).toBe(92 + 8);
  });
});
