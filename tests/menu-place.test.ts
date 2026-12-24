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

describe('menuHeight with a heading (the long-press book menu)', () => {
  test('the book title block over the menu adds its height and a divider', () => {
    const groups = [{ title: 'Move to', options: [1, 2, 3] }];
    expect(menuHeight(groups, 2, true) - menuHeight(groups, 2)).toBe(MENU.heading + MENU.divider);
  });
  test('Move to (3 shelves) plus Edit details and Remove: every row counted', () => {
    const h = menuHeight([{ title: 'Move to', options: [1, 2, 3] }], 2, true);
    expect(h).toBe(5 * MENU.row + MENU.title + MENU.heading + 2 * MENU.divider + MENU.pad * 2);
  });
  test('the title block is tall enough for a title line over an author line', () => {
    // heading type is 24pt a line, caption 18pt, plus 8pt padding above and below.
    expect(MENU.heading).toBeGreaterThanOrEqual(24 + 18 + 16);
  });
});

describe('long-press menus are wider', () => {
  test('over a narrow cover, the menu is wide enough for "Remove from bookshelf" on one line', () => {
    const p = placeMenu({ x: 20, y: 200, width: 105, height: 160 }, phone, 340, MENU.holdWidth);
    expect(p.width).toBe(MENU.holdWidth);
    expect(p.left).toBe(20);
  });
  test('a cover in the right-hand column keeps the wider menu on screen', () => {
    const p = placeMenu({ x: 265, y: 200, width: 105, height: 160 }, phone, 340, MENU.holdWidth);
    expect(p.left + p.width).toBe(phone.width - MENU.margin);
  });
});


describe('pick-one menus hang from the left (round 4)', () => {
  test('a full-width Book or Year button gets its menu at its left edge, not under the right side', () => {
    const p = placeMenu({ x: 20, y: 200, width: 350, height: 52 }, phone, 200, MENU.minWidth, 'left');
    expect(p.left).toBe(20);
    expect(p.width).toBe(MENU.maxWidth);
  });
  test('left alignment still keeps the menu on screen', () => {
    const p = placeMenu({ x: 300, y: 200, width: 70, height: 44 }, phone, 200, MENU.minWidth, 'left');
    expect(p.left + p.width).toBeLessThanOrEqual(phone.width - MENU.margin);
  });
});
