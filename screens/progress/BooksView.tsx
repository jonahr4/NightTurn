import { useRouter } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { Columns } from '../../components/charts';
import { Button, Chips } from '../../components/controls';
import { Icon } from '../../components/Icon';
import { Meter, Panel, Section } from '../../components/layout';
import { Spines } from '../../components/Spines';
import { Text } from '../../components/Text';
import { MONTHS, shortDate } from '../../lib/dates';
import { count, duration, plural } from '../../lib/format';
import { goalStatus, milestones } from '../../lib/insights';
import { yearPace, type YearPace } from '../../lib/goals';
import { setGoals } from '../../lib/db/write';
import { haptic } from '../../lib/haptics';
import { act, useLib, useStore } from '../../lib/store';
import { averagePace, totals } from '../../lib/stats';
import { booksByMonth, booksByYear, comeback, earned } from '../../lib/trends';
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

  const pace = yearPace(lib, today);
  // The shelf has a spine for each book of the goal, else of the benchmark year, else a dozen.
  const slots = pace?.goal ?? mark?.books ?? Math.max(12, done + data.reading.length);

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
  const goals = goalStatus(lib, today);
  const reach = milestones(lib, today).slice(0, 4);
  const passed = earned(lib);
  const all = totals(lib.sessions);
  const usual = averagePace(lib.sessions);

  return (
    <>
      <View style={{ gap: space.lg }}>
        <View>
          <Text variant="label" color="accent">
            {year} shelf
          </Text>
          <Text variant="title" accessibilityRole="header">
            {headline}
          </Text>
        </View>
        <Spines data={data} slots={slots} />
        <Text variant="caption">
          {pace ? `${pace.goal} spines, one for each book of your ${year} goal.` : mark ? `${mark.books} spines, one for each book you read in ${mark.year}.` : `A spine for each book you finish in ${year}.`} Finished books light up
          {near ? `; ${near.book.title} is ${near.percent}% filled` : ''}.
        </Text>
        {pace ? <GoalPace pace={pace} minutes={data.length && usual ? Math.round((pace.pagesNight * usual) / 60) : null} /> : <SetGoal year={year} />}
        {mark && data.pagesNight && done < mark.books ? (
          <Panel>
            <Text variant="label" color="accent">
              Reading like {mark.year}
            </Text>
            <Text>
              Matching your {mark.books} books of {mark.year} takes about <Text weight="700">{data.pagesNight} pages</Text>
              {data.minutesNight ? (
                <>
                  , or <Text weight="700">{data.minutesNight} minutes</Text>,
                </>
              ) : null}{' '}
              a night.
            </Text>
            <Text variant="caption">
              Estimated from {data.length}-page books{data.minutesNight ? ' at your usual pace' : ''}.
            </Text>
          </Panel>
        ) : null}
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

      <Section
        title="Goals"
        action={<Button kind="text" title={goals.books || goals.pages ? 'Edit' : 'Set a goal'} onPress={() => router.push('/goals')} />}
      >
        {goals.pages ? (
          <View style={{ gap: space.sm }}>
            <Text variant="heading">
              {goals.pages.done} of {goals.pages.goal} pages tonight
            </Text>
            <Meter value={goals.pages.done} max={goals.pages.goal} label="Pages a night goal" />
            <Text variant="caption">Reached on {goals.pages.hit} of the last 7 nights.</Text>
          </View>
        ) : null}
        {goals.books ? <Text color="dim">{goals.books.goal} books in {goals.books.year}, paced at the top of this page.</Text> : null}
        {!goals.pages ? <Text color="dim">{goals.books ? 'Add a pages a night goal too, if it helps.' : 'A books a year or pages a night target, with where you are heading.'}</Text> : null}
        <Button kind="text" title={mark ? `Comparing with ${mark.year}. Change` : 'Compare with a past year (optional)'} onPress={() => router.push('/benchmark')} style={{ alignSelf: 'flex-start' }} />
      </Section>

      {reach.length || passed.length ? (
        <Section title={reach.length ? reach[0].text : `${passed.length} milestones passed`}>
          {reach.length > 1 ? (
            <View style={{ gap: space.sm }}>
              <Text variant="label">Also within reach</Text>
              {reach.slice(1).map((m) => (
                <Text key={m.id}>{m.text}</Text>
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

/** The yearly goal, paced: a meter with where an even pace would be today, and plain words. */
function GoalPace({ pace, minutes }: { pace: YearPace; minutes: number | null }) {
  const c = useColors();
  const tone = pace.status === 'ahead' || pace.status === 'on' || pace.status === 'done' ? 'good' : pace.status === 'behind' ? 'bad' : 'ink';
  const evenAt = Math.min(100, (pace.expected / pace.goal) * 100);
  return (
    <Panel>
      <View accessible accessibilityRole="progressbar" accessibilityLabel={`${pace.done} of ${pace.goal} books. An even pace would be at ${Math.floor(pace.expected)} by today. ${pace.words}`} style={{ gap: space.xs }}>
        <View style={{ height: 10, borderRadius: 5, backgroundColor: c.raised, overflow: 'hidden' }}>
          <View style={{ width: `${Math.min(100, (pace.done / pace.goal) * 100)}%`, height: 10, backgroundColor: c.accent }} />
        </View>
        <View style={{ height: 14 }}>
          <View style={{ position: 'absolute', left: `${evenAt}%`, marginLeft: -1, top: -14, width: 2, height: 18, backgroundColor: c.ink, opacity: 0.7 }} />
        </View>
        <Text variant="caption" style={{ marginTop: -8 }}>
          The mark is where an even pace would be today: {Math.floor(pace.expected)} books.
        </Text>
      </View>
      <Text variant="heading" color={tone}>
        {pace.words}
      </Text>
      {pace.status !== 'done' ? (
        <Text color="dim">
          {pace.left} to go in {plural(pace.nightsLeft, 'night')}: about {plural(pace.pagesNight, 'page')} a night{minutes ? `, or ${minutes} minutes at your usual pace` : ''}.
        </Text>
      ) : null}
    </Panel>
  );
}

/** A goal in one tap, right here, without a trip to Settings. */
function SetGoal({ year }: { year: string }) {
  const router = useRouter();
  return (
    <View style={{ gap: space.xs }}>
      <Text variant="label">Set a goal for {year}</Text>
      <Chips
        options={[['12', '12 books'], ['24', '24 books'], ['30', '30 books'], ['52', '52 books'], ['other', 'Other']]}
        value={null}
        onChange={(v) => {
          if (v === 'other') return router.push('/goals');
          act((db) => setGoals(db, Number(v), useStore.getState().lib.settings.goals.pages_day));
          haptic.select();
        }}
      />
    </View>
  );
}
