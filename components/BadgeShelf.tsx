// The badges that belong to one part of Progress, drawn the same way everywhere: the beige pages from
// the Badges page in one row that scrolls sideways. Earned ones first (newest first), then the next of
// each kind still to come, with how far along it is. Habit shows the nights badges, Speed the timed ones.
import { useRouter } from 'expo-router';
import { badgeBoard, shelfTiles } from '../lib/badges';
import { useLib } from '../lib/store';
import { Button } from './controls';
import { BadgeRow, cellOfTile } from './Badges';
import { Section } from './layout';

export function BadgeShelf({ families, today, note }: { families: string[]; today: string; note: string }) {
  const lib = useLib();
  const router = useRouter();
  const board = badgeBoard(lib, today);
  const tiles = board.families.filter((f) => families.includes(f.family.key)).flatMap((f) => f.tiles);
  const shown = shelfTiles(tiles);
  if (!shown.length) return null;
  const got = tiles.filter((t) => t.earned).length;
  return (
    <Section title={got ? `${got} of ${tiles.length} badges here` : 'Badges'} note={note} action={<Button kind="text" title="All badges" onPress={() => router.push('/badges')} />}>
      <BadgeRow cells={shown.map(cellOfTile)} />
    </Section>
  );
}
