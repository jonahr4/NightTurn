import { useRouter } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { Calendar } from '../../components/Calendar';
import { Columns } from '../../components/charts';
import { Segments } from '../../components/controls';
import { Figures, Row, Section } from '../../components/layout';
import { Icon } from '../../components/Icon';
import { Pager } from '../../components/Pager';
import { Text } from '../../components/Text';
import { longDate, monthName, monthShort, shortDate, weekdayName } from '../../lib/dates';
import { duration, plural } from '../../lib/format';
import { byDay } from '../../lib/insights';
import { useLib } from '../../lib/store';
import { streaks, totals } from '../../lib/stats';
import { earliestPage, habitHighlights, monthsPage, type Lens } from '../../lib/habit';
import { firstDay, frequency, weekly, weekStreak } from '../../lib/trends';
import { space, useColors } from '../../theme';

export function Habit({ today }: { today: string }) {
  const lib = useLib();
  const router = useRouter();
  const c = useColors();
  const [day, setDay] = useState<string | null>(null);
  // One lens for the whole view: what the calendar shades and the months count.
  const [measure, setMeasure] = useState<Lens>('pages');
  const [page, setPage] = useState(0);
  const s = streaks(lib.sessions, today);
  const first = firstDay(lib.sessions);
  const perDay = byDay(lib.sessions);
  const freq = frequency(lib.sessions, today);

  const nudge = s.current
    ? s.readToday
      ? s.current >= s.longest && s.current > 1
        ? 'Your longest run yet. Keep the lamp on.'
        : s.current < s.longest
          ? `${plural(s.longest + 1 - s.current, 'more night')} to beat your best.`
          : 'Tomorrow night makes it a run.'
      : 'Read tonight to keep it alive.'
    : first
      ? 'One session tonight starts a new one.'
      : 'Your first session lights the first square.';

  const daySessions = day ? lib.sessions.filter((l) => l.date === day) : [];
  const dayTotal = totals(daySessions);

  const months = monthsPage(lib.sessions, today, page);
  const lastPage = earliestPage(first, today);
  const highlights = habitHighlights(lib.sessions, today, measure);
  const range = `${monthShort(`${months[0].key}-01`)} to ${monthShort(`${months[5].key}-01`)} ${months[5].key.slice(0, 4)}`;
  const tracked = months.filter((m) => m.tracked);
  const now = months[months.length - 1];
  const prev = months[months.length - 2];
  const word = measure === 'pages' ? 'page' : 'night';
  const name = (key: string) => monthName(`${key}-01`);
  const best = tracked.length ? tracked.reduce((a, b) => (b[measure] > a[measure] ? b : a)) : now;
  const pageTotal = months.reduce((n, m) => n + m[measure], 0);
  const monthHead = page
    ? tracked.length
      ? `${plural(pageTotal, word)} from ${range}`
      : `Nothing tracked from ${range}`
    : tracked.length < 2
      ? `${plural(now[measure], word)} so far in ${name(now.key)}`
      : best === now
        ? `${name(now.key)} is your best month yet`
        : now[measure] > prev[measure]
          ? `${name(now.key)} has already passed ${name(prev.key)}`
          : `Best month: ${name(best.key)}, ${plural(best[measure], word)}`;
  const monthNote = page
    ? tracked.length && tracked.length < months.length
      ? `Tracking began in ${name(tracked[0].key)}.`
      : tracked.length
        ? undefined
        : 'Months before your first session are left empty, not counted as zero.'
    : best !== now && best[measure] > now[measure]
      ? `${plural(best[measure] - now[measure], word)} more this month takes the top spot.`
      : tracked.length && tracked.length < months.length
        ? `Tracking began in ${name(tracked[0].key)}.`
        : undefined;

  const weeks = weekly(lib.sessions, today, 12);
  const sum = (list: typeof weeks) => list.reduce((n, w) => n + w.nights, 0);
  const recent = sum(weeks.slice(-4));
  const before = sum(weeks.slice(-8, -4));
  const weekHead = !weeks[weeks.length - 8].tracked
    ? `${plural(recent, 'night')} in the last four weeks`
    : recent > before
      ? `Building: ${plural(recent, 'night')} in four weeks, up from ${before}`
      : recent < before
        ? `${plural(recent, 'night')} in four weeks, after ${before} before that`
        : `Steady at ${plural(recent, 'night')} every four weeks`;

  return (
    <>
      <View style={{ gap: 4 }} accessible accessibilityLabel={`Current streak: ${plural(s.current, 'night')}. ${nudge}`}>
        <Text variant="label">Current streak</Text>
        <Text variant="display" color={s.current ? 'accent' : 'ink'}>
          {plural(s.current, 'night')}
        </Text>
        <Text color="dim">{nudge}</Text>
      </View>
      <Figures
        items={[
          { label: 'Longest streak', value: String(s.longest) },
          { label: 'Weeks running', value: String(weekStreak(lib.sessions, today)) },
          { label: freq.span >= 30 ? 'Of the last 30 nights' : `Of ${plural(freq.span, 'night')} so far`, value: String(freq.nights) },
        ]}
      />

      <Segments label="Measure in" options={[['pages', 'Pages'], ['nights', 'Nights']]} value={measure} onChange={setMeasure} />

      {highlights.length ? (
        <View style={{ gap: space.sm }} accessibilityLabel={`Highlights. ${highlights.join(' ')}`}>
          {highlights.map((h) => (
            <View key={h} style={{ flexDirection: 'row', gap: space.sm, alignItems: 'flex-start' }}>
              <View style={{ paddingTop: 3 }}>
                <Icon name="asterisk" size={13} color={c.accent} />
              </View>
              <Text style={{ flex: 1 }}>{h}</Text>
            </View>
          ))}
        </View>
      ) : null}

      <Section title={first ? `${plural(perDay.size, 'night')} of reading since ${shortDate(first)}` : 'Every night you read lights a square'}>
        <Calendar lens={measure} perDay={perDay} today={today} first={first} selected={day} onSelect={(d) => setDay(d === day ? null : d)} />
        {day ? (
          <View>
            <Text variant="heading">{`${weekdayName(day)}, ${longDate(day)}`}</Text>
            <Text variant="caption">{daySessions.length ? `${plural(dayTotal.pages, 'page')}${dayTotal.seconds ? `, ${duration(dayTotal.seconds)}` : ''}` : 'No reading logged'}</Text>
            {daySessions.map((l) => {
              const title = lib.books.find((b) => b.id === l.book_id)?.title ?? 'Unknown book';
              return (
                <Row key={l.id} onPress={() => router.push(`/session/${l.id}`)} label={`${title}, ${plural(l.pages, 'page')}`} chevron>
                  <Text>{title}</Text>
                  <Text variant="caption">{plural(l.pages, 'page')}</Text>
                </Row>
              );
            })}
          </View>
        ) : (
          <Text variant="caption" center>
            Tap a day to see what you read. Swipe or use the arrows for other months.
          </Text>
        )}
      </Section>

      {first ? (
        <>
          <Section title={monthHead} note={monthNote}>
            <Pager
              title={range}
              pageKey={String(page)}
              canBack={page < lastPage}
              canForward={page > 0}
              onBack={() => setPage(page + 1)}
              onForward={() => setPage(page - 1)}
              backLabel="Six months earlier"
              forwardLabel="Six months later"
            >
              <Columns
                label={`${measure} per month`}
                items={months.map((m) => ({
                  value: m[measure], text: String(m[measure]), label: monthShort(`${m.key}-01`), now: m.current, untracked: !m.tracked,
                  title: m.tracked ? `${name(m.key)}: ${plural(m.pages, 'page')} on ${plural(m.nights, 'night')}` : `${name(m.key)}: before tracking began`,
                }))}
              />
            </Pager>
          </Section>
          <Section title={weekHead} note={`Nights read each week. ${weeks[11].nights >= 3 ? 'Three or more this week: that is a habit.' : `${plural(3 - weeks[11].nights, 'more night')} this week makes three.`}`}>
            <Columns
              label="Nights read per week, last 12 weeks"
              height={70}
              items={weeks.map((w, i) => ({
                value: w.nights, text: String(w.nights), now: w.current, untracked: !w.tracked, label: i % 4 === 3 ? (w.current ? 'Now' : shortDate(w.start)) : ' ',
                title: `Week of ${shortDate(w.start)}: ${w.tracked ? plural(w.nights, 'night') : 'before tracking began'}`,
              }))}
            />
          </Section>
        </>
      ) : null}
    </>
  );
}
