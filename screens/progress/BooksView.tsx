import { useRouter } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { Columns } from '../../components/charts';
import { Button } from '../../components/controls';
import { Icon } from '../../components/Icon';
import { Meter, Panel, Section } from '../../components/layout';
import { Reach } from '../../components/Reach';
import { Spines } from '../../components/Spines';
import { Text } from '../../components/Text';
import { MONTHS, shortDate } from '../../lib/dates';
import { count, duration, plural } from '../../lib/format';
import { goalLine, goalStatus, milestones } from '../../lib/insights';
import { useLib } from '../../lib/store';
import { totals } from '../../lib/stats';
import { benchmarkOff, booksByMonth, booksByYear, comeback, earned } from '../../lib/trends';
import { space, useColors } from '../../theme';

export function BooksView({ today }: { today: string }) {
  const lib = useLib();
  const router = useRouter();
  const c = useColors();
  const [allMarks, setAllMarks] = useState(false);
  const data = comeback(lib, today);
  const done = data.finished.length;
  const near = data.reading[0];
  const { mark, year } = data;

  const headline = !mark.books
    ? done
      ? `${plural(done, 'book')} finished in ${year}`
      : 'Nothing finished yet this year'
    : done >= mark.books
      ? `You matched ${mark.year}. ${done} books.`
      : done
        ? `${plural(done, 'book')} of ${mark.books} on the ${year} shelf`
        : near
          ? `${near.book.title} will be first on the ${year} shelf`
          : `The ${year} shelf is waiting for its first book`;

  const years = booksByYear(lib, today);
  const best = years.reduce((a, b) => (b.books > a.books ? b : a));
  const thisYear = years.find((y) => y.current)!;
  const months = booksByMonth(lib, year).slice(0, Number(today.slice(5, 7)));
  const goals = goalStatus(lib, today);
  const reach = milestones(lib, today).slice(0, 4);
  const passed = earned(lib);
  const all = totals(lib.sessions);

  return (
    <>
      <View style={{ gap: space.lg }}>
        <View>
          <Text variant="label" color="accent">
            {mark.books ? `Reading like ${mark.year}` : `${year} shelf`}
          </Text>
          <Text variant="title" accessibilityRole="header">
            {headline}
          </Text>
        </View>
        {mark.books ? (
          <>
            <Spines data={data} />
            <Text variant="caption">
              {mark.books} spines, one for each book you read in {mark.year}. Finished books light up{near ? `; ${near.book.title} is ${near.percent}% filled` : ''}.
            </Text>
          </>
        ) : null}
        {mark.books && data.pagesNight && done < mark.books ? (
          <Panel>
            <Text>
              Matching {mark.year} takes about <Text weight="700">{data.pagesNight} pages</Text>
              {data.minutesNight ? (
                <>
                  , or <Text weight="700">{data.minutesNight} minutes</Text>,
                </>
              ) : null}{' '}
              a night.
              {mark.books > 12 ? ` One book a month is a good first rung: about ${Math.ceil((12 * data.length) / 365)} pages.` : ''}
            </Text>
            <Text variant="caption">
              Estimated from {data.length}-page books{data.minutesNight ? ' at your usual pace' : ''}.
            </Text>
          </Panel>
        ) : null}
        {benchmarkOff(lib) ? null : <Button kind="text" title={mark.books ? 'Change what you are measuring against' : 'Compare with a past year'} onPress={() => router.push('/benchmark')} />}
      </View>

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

      <Section title="Goals" action={<Button kind="text" title={goals.books || goals.pages ? 'Edit' : 'Set a goal'} onPress={() => router.push('/goals')} />}>
        {goals.books ? (
          <View style={{ gap: space.sm }}>
            <Text variant="heading">
              {goals.books.done} of {goals.books.goal} books in {goals.books.year}
            </Text>
            <Meter value={goals.books.done} max={goals.books.goal} label="Books goal" />
            <Text variant="caption">
              {goalLine(goals.books)}
              {goals.books.done ? ` At this rate: ${goals.books.projected} by Dec 31.` : ''}
            </Text>
          </View>
        ) : null}
        {goals.pages ? (
          <View style={{ gap: space.sm }}>
            <Text variant="heading">
              {goals.pages.done} of {goals.pages.goal} pages tonight
            </Text>
            <Meter value={goals.pages.done} max={goals.pages.goal} label="Pages a night goal" />
            <Text variant="caption">Reached on {goals.pages.hit} of the last 7 nights.</Text>
          </View>
        ) : null}
        {!goals.books && !goals.pages ? <Text color="dim">A books a year or pages a night target, with where you are heading.</Text> : null}
      </Section>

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

      <Section>
        <Button title={`Your ${year} in review`} onPress={() => router.push(`/year/${year}`)} />
        <Text variant="caption" center>
          {count(all.pages)} pages, {duration(all.seconds)} timed, {plural(all.sessions, 'session')}
        </Text>
      </Section>
    </>
  );
}
