import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { ScrollView, View } from 'react-native';
import { Columns } from '../components/charts';
import { MenuPicker } from '../components/OptionList';
import { Cover } from '../components/Cover';
import { Icon } from '../components/Icon';
import { Figures, Panel, Screen, Section } from '../components/layout';
import { Press } from '../components/Press';
import { Text } from '../components/Text';
import { dayOf, MONTHS, shortDate } from '../lib/dates';
import { clock, count, duration, plural } from '../lib/format';
import { yearReview, years } from '../lib/insights';
import { useLib } from '../lib/store';
import { yearStory } from '../lib/yearStory';
import { space, useColors } from '../theme';

type Tile = { label: string; value: string; detail?: string; go?: string };

/** One highlight: what it is, the figure, and where it came from. */
function HighlightTile({ t }: { t: Tile }) {
  const c = useColors();
  const router = useRouter();
  const body = (
    <Panel style={{ padding: space.md, gap: 4, flex: 1 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
        <Icon name="asterisk" size={10} color={c.accent} />
        <Text variant="caption" numberOfLines={1} style={{ flex: 1 }}>
          {t.label}
        </Text>
      </View>
      <Text variant="title" numberOfLines={1} adjustsFontSizeToFit>
        {t.value}
      </Text>
      {t.detail ? (
        <Text variant="caption" numberOfLines={2}>
          {t.detail}
        </Text>
      ) : null}
    </Panel>
  );
  const style = { flexBasis: '47%' as const, flexGrow: 1, display: 'flex' as const };
  return t.go ? (
    <Press accessibilityLabel={`${t.label}: ${t.value}${t.detail ? `, ${t.detail}` : ''}`} accessibilityHint="Opens the session" onPress={() => router.push(t.go as never)} style={style}>
      {body}
    </Press>
  ) : (
    <View accessible accessibilityLabel={`${t.label}: ${t.value}${t.detail ? `, ${t.detail}` : ''}`} style={style}>
      {body}
    </View>
  );
}

export default function Year() {
  const params = useLocalSearchParams<{ year: string }>();
  const lib = useLib();
  const router = useRouter();
  const c = useColors();
  const [year, setYear] = useState(params.year);
  const [yearMenu, setYearMenu] = useState(false);
  const all = years(lib);
  const y = yearReview(lib, year);
  const story = yearStory(y);
  const current = year === dayOf().slice(0, 4);
  const bookOf = (id: string) => lib.books.find((b) => b.id === id);
  const fast = y.records.fastest;

  const tiles: Tile[] = [];
  if (y.bigNight) tiles.push({ label: 'Biggest night', value: plural(y.bigNight[1], 'page'), detail: shortDate(y.bigNight[0]) });
  if (fast) tiles.push({ label: 'Fastest 10 pages', value: clock(fast.value), detail: [bookOf(fast.lap.book_id)?.title, shortDate(fast.lap.date)].filter(Boolean).join(', '), go: `/session/${fast.lap.id}` });
  if (y.hour.usual) tiles.push({ label: 'Favourite hour', value: y.hour.usual.label[0].toUpperCase() + y.hour.usual.label.slice(1), detail: `${plural(y.hour.usual.sessions, 'session')} started then` });
  if (story.author) tiles.push({ label: 'Most read author', value: story.author.name, detail: `${plural(story.author.pages, 'page')}, ${story.author.share}% of the year` });
  if (y.quotes) tiles.push({ label: 'Quotes kept', value: String(y.quotes) });
  const top = y.topBook?.[0];

  return (
    <Screen>
      <Stack.Screen options={{ title: `${year} in review` }} />
      {all.length > 1 ? <MenuPicker first label="Year" options={all.map((a) => [a, a])} value={year} onChange={setYear} open={yearMenu} onToggle={() => setYearMenu(!yearMenu)} /> : null}

      <View style={{ gap: 2 }}>
        <Text variant="display" color="accent">
          {count(y.pages)}
        </Text>
        <Text color="dim">
          pages over {plural(y.nights, 'night')}
          {current ? ', so far' : ''}
          {story.perNight ? `. About ${story.perNight} a night.` : ''}
        </Text>
      </View>
      <Figures items={[{ label: 'Time on the clock', value: duration(y.seconds) }, { label: 'Books finished', value: String(y.finished.length) }, { label: 'Best streak', value: String(y.longestStreak) }]} />

      {y.pages ? (
        <Section title="Pages by month" note={story.monthLine ?? undefined}>
          <Columns label="Pages by month" items={y.months.map((p, i) => ({ value: p, text: p ? String(p) : '', label: MONTHS[i][0], now: i === story.month?.index, title: `${MONTHS[i]}: ${plural(p, 'page')}` }))} />
        </Section>
      ) : (
        <Section>
          <Text color="dim">No reading logged in {year}.</Text>
        </Section>
      )}

      {top && story.book ? (
        <Section title="Most read">
          <Press accessibilityLabel={`Most read: ${top.title}, ${plural(story.book.pages, 'page')}, ${story.book.share}% of the year`} accessibilityHint="Opens the book" onPress={() => router.push(`/book/${top.id}`)}>
            <Panel style={{ flexDirection: 'row', alignItems: 'center', gap: space.lg }}>
              <Cover book={top} size="l" />
              <View style={{ flex: 1, gap: space.xs }}>
                <Text variant="title" numberOfLines={3}>
                  {top.title}
                </Text>
                {top.author ? <Text color="dim">{top.author}</Text> : null}
                <Text variant="figure" color="accent" style={{ marginTop: space.sm }}>
                  {story.book.share}%
                </Text>
                <Text variant="caption">of your pages this year, {plural(story.book.pages, 'page')}</Text>
              </View>
              <Icon name="chevron" size={14} color={c.dim} />
            </Panel>
          </Press>
        </Section>
      ) : null}

      {tiles.length ? (
        <Section title="Highlights">
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.md }}>
            {tiles.map((t) => (
              <HighlightTile key={t.label} t={t} />
            ))}
          </View>
        </Section>
      ) : null}

      {y.finished.length ? (
        <Section title="Finished" note={plural(y.finished.length, 'book')}>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: space.md }}>
            {y.finished.map((b) => (
              <Press key={b.id} accessibilityLabel={`${b.title}${b.rating ? `, ${b.rating} stars` : ''}`} onPress={() => router.push(`/book/${b.id}`)} style={{ width: 96, gap: space.xs, alignItems: 'center' }}>
                <Cover book={b} size="l" />
                <Text variant="caption" center numberOfLines={2}>
                  {b.title}
                </Text>
              </Press>
            ))}
          </ScrollView>
        </Section>
      ) : null}
    </Screen>
  );
}
