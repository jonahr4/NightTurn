// Every badge there is, from Settings: which are earned, how far along the rest are, and what each
// one takes. Locked badges are the same beige page with the wheel part-filled, so the page reads as
// a shelf still filling up rather than a wall of grey.
import { View } from 'react-native';
import { BadgeGrid, BadgeRow, cellOfTile } from '../components/Badges';
import { BadgePage } from '../components/BadgePage';
import { Screen, Section } from '../components/layout';
import { Text } from '../components/Text';
import { useToday } from '../hooks';
import { badgeBoard } from '../lib/badges';
import { useLib } from '../lib/store';
import { space } from '../theme';

export default function Badges() {
  const lib = useLib();
  const today = useToday();
  const board = badgeBoard(lib, today);
  const newest = board.families
    .flatMap((f) => f.tiles)
    .filter((t) => t.earned)
    .sort((a, b) => b.earned!.date.localeCompare(a.earned!.date))[0];

  return (
    <Screen>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.lg }}>
        <View style={{ flex: 1, gap: space.xs }}>
          <Text variant="label" color="accent">
            Badges
          </Text>
          <Text variant="title" accessibilityRole="header">
            {board.earned ? `${board.earned} earned, ${board.total - board.earned} still to find` : `${board.total} to find`}
          </Text>
          <Text variant="caption">Worked out from your own sessions and books. Tap any page to see what it takes, or which book earned it.</Text>
        </View>
        {newest ? <BadgePage kind={newest.kind} value={newest.value} pct={100} earned size={64} /> : null}
      </View>

      {board.closest.length ? (
        <Section title="Closest" note="Started, and nearest to done.">
          <BadgeRow cells={board.closest.slice(0, 6).map(cellOfTile)} />
        </Section>
      ) : null}

      {board.families.map(({ family, tiles }) =>
        tiles.length ? (
          <Section key={family.key} title={family.title} note={`${tiles.filter((t) => t.earned).length} of ${tiles.length}. ${family.blurb}`}>
            <BadgeGrid cells={tiles.map(cellOfTile)} />
          </Section>
        ) : null,
      )}
    </Screen>
  );
}
