// Pop-up menus (PR #40 review): a menu hangs under the button that opened it, lines up with it,
// flips above when there is more room there, and never leaves the screen.
import { describe, expect, test } from '@jest/globals';
import { MENU, menuHeight, placeMenu } from '../lib/menu';

const phone = { width: 390, height: 844, top: 47, bottom: 34 };

describe('placeMenu', () => {
  test('a narrow button: the menu starts at its left edge, just under it', () => {
    const p = placeMenu({ x: 20, y: 200, width: 150, height: 48 }, phone, 300);
    expect(p).toMatchObject({ left: 20, width: MENU.minWidth, top: 200 + 48 + MENU.gap });
    expect(p.bottom).toBeUndefined();
  });

  test('a full-width row: the menu sits under its right side, where the value is', () => {
    const p = placeMenu({ x: 20, y: 200, width: 350, height: 52 }, phone, 200);
    expect(p.width).toBe(MENU.maxWidth);
    expect(p.left + p.width).toBe(370);
  });

  test('never runs off the right edge', () => {
    const p = placeMenu({ x: 300, y: 200, width: 70, height: 44 }, phone, 200);
    expect(p.left + p.width).toBeLessThanOrEqual(phone.width - MENU.margin);
    expect(p.left).toBeGreaterThanOrEqual(MENU.margin);
  });

  test('near the bottom it opens upward when it would not fit below', () => {
    const p = placeMenu({ x: 20, y: 640, width: 350, height: 52 }, phone, 400);
    expect(p.top).toBeUndefined();
    expect(p.bottom).toBe(844 - 640 + MENU.gap);
    expect(p.maxHeight).toBe(640 - MENU.gap - MENU.margin - phone.top);
  });

  test('a long menu with more room below opens down and scrolls inside its room', () => {
    const p = placeMenu({ x: 20, y: 250, width: 200, height: 48 }, phone, 2000);
    expect(p.top).toBe(250 + 48 + MENU.gap);
    expect(p.maxHeight).toBe(844 - 34 - MENU.margin - (250 + 48 + MENU.gap));
  });
});

describe('menuHeight', () => {
  test('rows, titles, and a divider between groups', () => {
    expect(menuHeight([{ options: [1, 2, 3] }])).toBe(3 * MENU.row + MENU.pad * 2);
    expect(menuHeight([{ title: 'Sort by', options: [1, 2] }, { title: 'Order', options: [1, 2] }])).toBe(4 * MENU.row + 2 * MENU.title + MENU.divider + MENU.pad * 2);
  });

  test('a command under the choices adds its row and a divider', () => {
    expect(menuHeight([{ options: [1] }], 1)).toBe(2 * MENU.row + MENU.divider + MENU.pad * 2);
  });
});
