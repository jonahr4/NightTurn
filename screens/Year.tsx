import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { ScrollView, View } from 'react-native';
import { Columns } from '../components/charts';
import { Chips } from '../components/controls';
import { Cover } from '../components/Cover';
import { Figures, Screen, Section } from '../components/layout';
import { Press } from '../components/Press';
import { Text } from '../components/Text';
import { dayOf, MONTHS, shortDate } from '../lib/dates';
import { clock, count, duration, plural } from '../lib/format';
import { yearReview, years } from '../lib/insights';
import { useLib } from '../lib/store';
import { space } from '../theme';

export default function Year() {
  const params = useLocalSearchParams<{ year: string }>();
  const lib = useLib();
  const router = useRouter();
  const [year, setYear] = useState(params.year);
  const all = years(lib);
  const y = yearReview(lib, year);
  const highlights: [string, string | null][] = [
    ['Biggest night', y.bigNight ? `${plural(y.bigNight[1], 'page')} on ${shortDate(y.bigNight[0])}` : null],
    ['Most read book', y.topBook ? `${y.topBook[0].title}, ${plural(y.topBook[1], 'page')}` : null],
    ['Most read author', y.topAuthor ? `${y.topAuthor[0]}, ${plural(y.topAuthor[1], 'page')}` : null],
    ['Fastest 10 pages', y.records.fastest ? clock(y.records.fastest.value) : null],
    ['Favourite hour', y.hour.usual ? `Usually ${y.hour.usual.label}` : null],
    ['Quotes kept', y.quotes ? String(y.quotes) : null],
  ];
  return (
    <Screen>
      <Stack.Screen options={{ title: `${year} in review` }} />
      {all.length > 1 ? <Chips options={all.map((a) => [a, a])} value={year} onChange={setYear} /> : null}
      <View>
        <Text variant="display" color="accent">
          {count(y.pages)}
        </Text>
        <Text color="dim">
          pages over {plural(y.nights, 'night')}
          {year === dayOf().slice(0, 4) ? ', so far' : ''}
        </Text>
      </View>
      <Figures items={[{ label: 'Time on the clock', value: duration(y.seconds) }, { label: 'Books finished', value: String(y.finished.length) }, { label: 'Best streak', value: String(y.longestStreak) }]} />
      {y.pages ? (
        <Section title="Pages by month">
          <Columns label="Pages by month" items={y.months.map((p, i) => ({ value: p, text: p ? String(p) : '', label: MONTHS[i][0], title: `${MONTHS[i]}: ${plural(p, 'page')}` }))} />
        </Section>
      ) : (
        <Text color="dim">No timed reading logged in {year}.</Text>
      )}
      <Section title="Highlights">
        {highlights
          .filter((h) => h[1])
          .map(([label, value]) => (
            <View key={label} accessible>
              <Text variant="caption">{label}</Text>
              <Text variant="heading">{value}</Text>
            </View>
          ))}
      </Section>
      {y.finished.length ? (
        <Section title="Finished">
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
