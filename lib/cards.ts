// Catalogue cards seen this visit, so a detail sheet can open one by its work id.
import type { Card } from './catalog';

export const cards = new Map<string, Card>();
export const remember = <T extends Card>(list: T[]) => {
  for (const c of list) cards.set(c.work, c);
  return list;
};
