// The Goals sheet, opened from the Goals pill on Progress (and from Settings). Everything about
// goals in one place: the year paced in full, tonight's pages, the past year you compare with,
// and an Options flap to set them.
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { Button, Field } from '../components/controls';
import { readWhole } from '../components/forms';
import { Icon } from '../components/Icon';
import { Meter, Panel, Sheet } from '../components/layout';
import { Press } from '../components/Press';
import { Text } from '../components/Text';
import { useAttempt, useToday } from '../hooks';
import { benchmarkOf } from '../lib/benchmark';
import { setBenchmark, setGoals } from '../lib/db/write';
import { plural } from '../lib/format';
import { yearPace } from '../lib/goals';
import { haptic } from '../lib/haptics';
import { goalStatus } from '../lib/insights';
import { averagePace } from '../lib/stats';
import { act, useLib } from '../lib/store';
import { comeback } from '../lib/trends';
import { space, useColors } from '../theme';
import { GoalPace, SetGoal } from './progress/GoalParts';

export default function Goals() {
  const lib = useLib();
  const today = useToday();
  const c = useColors();
  const params = useLocalSearchParams<{ edit?: string }>();
  const year = today.slice(0, 4);
  const goals = lib.settings.goals;
  const mark = benchmarkOf(lib);
  const pace = yearPace(lib, today);
  const status = goalStatus(lib, today);
  const data = comeback(lib, today);
  const usual = averagePace(lib.sessions);
  const [open, setOpen] = useState(params.edit === '1');
  useEffect(() => {
    if (params.edit === '1') setOpen(true);
  }, [params.edit]);

  return (
    <Sheet title="Goals" subtitle={`Your ${year} goals, how they are going, and the year you measure against.`}>
      <View style={{ gap: space.sm }}>
        <Text variant="label" color="accent">
          Books in {year}
        </Text>
        {pace ? (
          <>
            <Text variant="title">{pace.status === 'done' ? `Goal reached: ${pace.done} of ${pace.goal} books` : `${pace.done} of ${pace.goal} books`}</Text>
            <GoalPace style={{ backgroundColor: c.bg }} pace={pace} minutes={data.length && usual ? Math.round((pace.pagesNight * usual) / 60) : null} />
          </>
        ) : (
          <SetGoal year={year} />
        )}
      </View>

      {status.pages ? (
        <View style={{ gap: space.sm }}>
          <Text variant="label" color="accent">
            Pages a night
          </Text>
          <Text variant="heading">
            {status.pages.done} of {status.pages.goal} pages tonight
          </Text>
          <Meter value={status.pages.done} max={status.pages.goal} label="Pages a night goal" />
          <Text variant="caption">Reached on {status.pages.hit} of the last 7 nights.</Text>
        </View>
      ) : null}

      {mark ? (
        <View style={{ gap: space.sm }}>
          <Text variant="label" color="accent">
            Reading like {mark.year}
          </Text>
          <Panel style={{ backgroundColor: c.bg }}>
            <Text>
              You read {plural(mark.books, 'book')} in {mark.year}.{' '}
              {data.pagesNight && data.finished.length < mark.books ? (
                <>
                  Matching it takes about <Text weight="700">{data.pagesNight} pages</Text>
                  {data.minutesNight ? (
                    <>
                      , or <Text weight="700">{data.minutesNight} minutes</Text>,
                    </>
                  ) : null}{' '}
                  a night.
                </>
              ) : data.finished.length >= mark.books ? (
                `${year} has already matched it.`
              ) : null}
            </Text>
            {data.pagesNight && data.finished.length < mark.books ? (
              <Text variant="caption">
                Estimated from {data.length}-page books{data.minutesNight ? ' at your usual pace' : ''}.
              </Text>
            ) : null}
          </Panel>
        </View>
      ) : null}

      <View style={{ borderTopWidth: 1, borderColor: c.line, paddingTop: space.sm }}>
        <Press
          accessibilityRole="button"
          accessibilityState={{ expanded: open }}
          accessibilityLabel="Options"
          onPress={() => {
            haptic.select();
            setOpen(!open);
          }}
          style={{ flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: 56 }}
        >
          <View style={{ flex: 1 }}>
            <Text weight="600">Options</Text>
            <Text variant="caption">{summary(goals, mark)}</Text>
          </View>
          <Icon name={open ? 'down' : 'chevron'} size={16} color={c.dim} />
        </Press>
        {open ? <Options year={year} /> : null}
      </View>
    </Sheet>
  );
}

function summary(goals: { books_year: number; pages_day: number }, mark: { year: number; books: number } | null) {
  const parts = [goals.books_year ? `${goals.books_year} books a year` : '', goals.pages_day ? `${goals.pages_day} pages a night` : '', mark ? `comparing with ${mark.year}` : ''].filter(Boolean);
  return parts.length ? parts.join(', ') : 'Set a books a year or pages a night goal, and a past year to match.';
}

/** The goals and the past year to match, set in one place and saved together. */
function Options({ year }: { year: string }) {
  const lib = useLib();
  const goals = lib.settings.goals;
  const mark = benchmarkOf(lib);
  const router = useRouter();
  const { error, attempt } = useAttempt();
  const [books, setBooks] = useState(goals.books_year ? String(goals.books_year) : '');
  const [pages, setPages] = useState(goals.pages_day ? String(goals.pages_day) : '');
  const [pastYear, setPastYear] = useState(mark ? String(mark.year) : '');
  const [pastBooks, setPastBooks] = useState(mark ? String(mark.books) : '');
  const [saved, setSaved] = useState(false);
  const save = () =>
    attempt(() => {
      const y = readWhole(pastYear, 'Year');
      const n = readWhole(pastBooks, 'Books that year');
      if (!y !== !n) throw new Error('For a past year, fill in both the year and its books, or leave both empty.');
      const b = readWhole(books, 'Books');
      const p = readWhole(pages, 'Pages');
      act((db) => {
        setGoals(db, b, p);
        if (y) setBenchmark(db, y, n);
        else if (mark) setBenchmark(db, mark.year, 0);
      });
      haptic.tap();
      setSaved(true);
      router.setParams({ edit: undefined });
    });
  const edit = (set: (v: string) => void) => (v: string) => {
    set(v);
    setSaved(false);
  };
  return (
    <View style={{ gap: space.lg, paddingBottom: space.lg }}>
      <Text variant="caption">Leave a box empty for no goal.</Text>
      <Field label={`Books to finish in ${year}`} value={books} onChangeText={edit(setBooks)} keyboardType="number-pad" placeholder="e.g. 12" />
      <Field label="Pages a night" value={pages} onChangeText={edit(setPages)} keyboardType="number-pad" placeholder="e.g. 20" />
      <View style={{ gap: space.sm }}>
        <Text variant="label">A past year to match (optional)</Text>
        <Text variant="caption">If there is a year you read a lot, the Books view measures against it.</Text>
        <Field label="Year" value={pastYear} onChangeText={edit(setPastYear)} keyboardType="number-pad" placeholder="e.g. 2020" />
        <Field label="Books you read that year" value={pastBooks} onChangeText={edit(setPastBooks)} keyboardType="number-pad" placeholder="e.g. 50" />
      </View>
      {error ? <Text color="bad">{error}</Text> : null}
      <Button kind="primary" title={saved ? 'Saved' : 'Save goals'} onPress={save} />
    </View>
  );
}
