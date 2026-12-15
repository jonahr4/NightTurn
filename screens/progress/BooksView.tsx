import { useRouter } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { Columns } from '../../components/charts';
import { Button } from '../../components/controls';
import { Press } from '../../components/Press';
import { Icon } from '../../components/Icon';
import { Panel, Section } from '../../components/layout';
import { Reach } from '../../components/Reach';
import { Spines } from '../../components/Spines';
import { Text } from '../../components/Text';
import { MONTHS, shortDate } from '../../lib/dates';
import { count, duration, plural } from '../../lib/format';
import { milestones } from '../../lib/insights';
import { yearPace, type YearPace } from '../../lib/goals';
import { useLib } from '../../lib/store';
import { PaceBar, toneOf } from './GoalParts';
import { totals } from '../../lib/stats';
import { booksByMonth, booksByYear, comeback, earned } from '../../lib/trends';
import { CHROME_SCALE, space, useColors } from '../../theme';

export function BooksView({ today }: { today: string }) {
  const lib = useLib();
  const router = useRouter();
  const c = useColors();
  const [allMarks, setAllMarks] = useState(false);
  const data = comeback(lib, today);
  const done = data.finished.length;
  const near = data.reading[0];
  const { mark, year } = data;

  const pace = yearPace(lib, today);
  // One shelf: a spine for each book of the goal, else a dozen (more if you have outgrown it). The past year
  // you compare with lives in the Goals sheet, so the top of the page stays short.
  const slots = pace?.goal ?? Math.max(12, done + data.reading.length);

  const headline = pace
    ? pace.status === 'done'
      ? `Goal reached: ${done} books in ${year}`
      : `${done} of ${pace.goal} books in ${year}`
    : done
      ? `${plural(done, 'book')} finished in ${year}`
      : near
        ? `${near.book.title} will be first on the ${year} shelf`
        : `The ${year} shelf is waiting for its first book`;

  const years = booksByYear(lib, today);
  const best = years.reduce((a, b) => (b.books > a.books ? b : a));
  const thisYear = years.find((y) => y.current)!;
  const months = booksByMonth(lib, year).slice(0, Number(today.slice(5, 7)));
  const reach = milestones(lib, today).slice(0, 4);
  const passed = earned(lib);
  const all = totals(lib.sessions);

  return (
    <>
      <View style={{ gap: space.lg }}>
        <View>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space.md }}>
            <Text variant="label" color="accent">
              {year} shelf
            </Text>
            <Press accessibilityLabel="Goals" accessibilityHint="Opens your reading goals" onPress={() => router.push('/goals')} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }} style={{ minHeight: 0, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: space.xs, height: 30, paddingHorizontal: space.md, borderRadius: 15, backgroundColor: c.raised }}>
              <Text variant="label" color="accent" maxFontSizeMultiplier={CHROME_SCALE}>
                Goals
              </Text>
              <Icon name="chevron" size={11} color={c.accent} weight="semibold" />
            </Press>
          </View>
          <Text variant="title" accessibilityRole="header">
            {headline}
          </Text>
        </View>
        <Spines data={data} slots={slots} />
        <Text variant="caption">
          {pace ? `${pace.goal} spines, one for each book of your ${year} goal.` : `A spine for each book you finish in ${year}.`} Finished books light up
          {near ? `; ${near.book.title} is ${near.percent}% filled` : ''}.
        </Text>
        <GoalStrip pace={pace} year={year} mark={mark ? mark.year : null} />
      </View>

      {reach.length || passed.length ? (
        <Section title={reach.length ? 'Within reach' : `${passed.length} milestones passed`} note={reach.length ? 'The next marks, nearest first. Bars run from the last mark you passed.' : undefined}>
          {reach.length ? (
            <View style={{ gap: space.sm }}>
              {reach.map((m) => (
                <Reach key={m.id} m={m} />
              ))}
            </View>
          ) : null}
          {passed.length ? (
            <View style={{ gap: space.sm }}>
              <Text variant="label">Already yours</Text>
              {passed.slice(0, allMarks ? 100 : 4).map((m) => (
                <View key={m.date + m.text} style={{ flexDirection: 'row', gap: space.sm, alignItems: 'center' }}>
                  <Icon name="asterisk" size={13} color={c.accent} />
                  <Text style={{ flex: 1 }}>{m.text}</Text>
                  <Text variant="caption">{shortDate(m.date)}</Text>
                </View>
              ))}
              {passed.length > 4 && !allMarks ? <Button kind="text" title={`All ${passed.length}`} onPress={() => setAllMarks(true)} /> : null}
            </View>
          ) : null}
        </Section>
      ) : null}

      {years.length > 1 ? (
        <Section
          title={best.books ? (best.current ? `${best.year} is your biggest year on record` : `${best.year} is the year to chase: ${plural(best.books, 'book')}`) : 'No finished books on record yet'}
          note={`${years.some((y) => y.told) ? 'The outlined bar is your own figure. ' : ''}${thisYear.books ? '' : `${thisYear.year} has no finishes yet. `}Years with nothing on record are left out; a Goodreads import in Settings fills them in.${data.undated ? ` ${plural(data.undated, 'finished book')} without a date ${data.undated === 1 ? 'is' : 'are'} not counted.` : ''}`}
        >
          <Columns label="Books finished per year" items={years.slice(-8).map((y) => ({ value: y.books, text: String(y.books), label: y.year, now: y.current, outlined: y.told, title: `${y.year}: ${plural(y.books, 'book')}${y.told ? ', your figure' : ''}` }))} />
        </Section>
      ) : null}

      {done ? (
        <Section title={`${plural(data.last12, 'book')} in the last 12 months`} note={`Finished in ${year}, by month.`}>
          <Columns label="Books finished by month" height={70} items={months.map((n, i) => ({ value: n, text: n ? String(n) : '', label: MONTHS[i][0], now: i === months.length - 1, title: `${MONTHS[i]}: ${plural(n, 'book')}` }))} />
        </Section>
      ) : null}

      <Section>
        <Button title={`Your ${year} in review`} onPress={() => router.push(`/year/${year}`)} />
        <Text variant="caption" center>
          {count(all.pages)} pages, {duration(all.seconds)} timed, {plural(all.sessions, 'session')}
        </Text>
      </Section>
    </>
  );
}

/** The yearly goal at a glance: the bar and the verdict. The full detail is in the Goals sheet, one tap away. */
function GoalStrip({ pace, year, mark }: { pace: YearPace | null; year: string; mark: number | null }) {
  const router = useRouter();
  const c = useColors();
  return (
    <Press accessibilityRole="button" accessibilityLabel={pace ? `${year} goal. ${pace.words} Opens Goals.` : `Set a ${year} goal. Opens Goals.`} onPress={() => router.push('/goals')}>
      <Panel style={{ gap: space.sm }}>
        {pace ? <PaceBar pace={pace} /> : null}
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md, marginTop: pace ? space.xs : 0 }}>
          <View style={{ flex: 1, gap: 2 }}>
            <Text weight="600" color={pace ? toneOf(pace) : 'ink'}>
              {pace ? pace.words : `Set a goal for ${year}`}
            </Text>
            <Text variant="caption">{pace ? (pace.status === 'done' ? `${pace.done} of ${pace.goal} books.` : `${plural(pace.left, 'book')} to go in ${plural(pace.nightsLeft, 'night')}.`) : 'A books a year or pages a night target, with where you are heading.'}{mark ? ` Comparing with ${mark}.` : ''}</Text>
          </View>
          <Icon name="chevron" size={14} color={c.dim} />
        </View>
      </Panel>
    </Press>
  );
}
