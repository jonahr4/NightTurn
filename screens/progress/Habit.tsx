import { useRouter } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { Calendar, type CalendarMode } from '../../components/Calendar';
import { Cover } from '../../components/Cover';
import { MonthStrip, stripName, stripTitle } from '../../components/MonthStrip';
import { Columns } from '../../components/charts';
import { BadgeShelf } from '../../components/BadgeShelf';
import { Pill } from '../../components/Pill';
import { Figures, Row, Section } from '../../components/layout';
import type { ReactNode } from 'react';
import { Text } from '../../components/Text';
import { addDays, monthShort, shortDate, weekdayName } from '../../lib/dates';
import { duration, plural } from '../../lib/format';
import { byDay } from '../../lib/insights';
import { useLib } from '../../lib/store';
import { streaks, totals } from '../../lib/stats';
import { habitCards, type Lens } from '../../lib/habit';
import { firstDay, frequency, monthly, weekly, weekStreak } from '../../lib/trends';
import { space } from '../../theme';

export function Habit({ today }: { today: string }) {
  const lib = useLib();
  const router = useRouter();
  const [day, setDay] = useState<string | null>(null);
  const [week, setWeek] = useState<string | null>(null);
  // One lens for the whole view: what the calendar shades and the months count.
  const [measure, setMeasure] = useState<Lens>('pages');
  const [mode, setMode] = useState<CalendarMode>('month');
  const [startAt, setStartAt] = useState<number | null>(null);
  const s = streaks(lib.sessions, today);
  const first = firstDay(lib.sessions);
  const perDay = byDay(lib.sessions);
  const sessionsPerDay = new Map<string, number>();
  for (const l of lib.sessions) sessionsPerDay.set(l.date, (sessionsPerDay.get(l.date) ?? 0) + 1);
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

  // The sessions under the calendar: the day tapped, else (in the year view) the week opened.
  const weekEnd = week ? addDays(week, 6) : '';
  const range = day ?? (mode === 'year' && week ? week : null);
  const daySessions = day ? lib.sessions.filter((l) => l.date === day) : range ? lib.sessions.filter((l) => l.date >= week! && l.date <= weekEnd) : [];
  const dayTotal = totals(daySessions);
  const rangeHead = day ? `Sessions on ${weekdayName(day)}, ${shortDate(day)}` : range ? `Sessions, ${shortDate(week!)} to ${shortDate(weekEnd)}` : '';

  // Every month from January of the year reading began (at least six), so the strip can be dragged back.
  const span = first ? (Number(today.slice(0, 4)) - Number(first.slice(0, 4))) * 12 + Number(today.slice(5, 7)) : 6;
  const all = monthly(lib.sessions, today, Math.max(6, span));
  const lastStart = all.length - 6;
  const start = Math.min(startAt ?? lastStart, lastStart);
  const months = all.slice(start, start + 6);
  const atNow = start === lastStart;
  const cards = habitCards(lib.sessions, today, measure);
  const name = stripName;
  const yearOf = (k: string) => k.slice(0, 4);
  const span6 = yearOf(months[0].key) === yearOf(months[5].key)
    ? `${monthShort(`${months[0].key}-01`)} to ${monthShort(`${months[5].key}-01`)} ${yearOf(months[5].key)}`
    : `${monthShort(`${months[0].key}-01`)} ${yearOf(months[0].key)} to ${monthShort(`${months[5].key}-01`)} ${yearOf(months[5].key)}`;
  const tracked = months.filter((m) => m.tracked);
  const now = months[months.length - 1];
  const prev = months[months.length - 2];
  const word = measure === 'pages' ? 'page' : 'session';
  const best = tracked.length ? tracked.reduce((a, b) => (b[measure] > a[measure] ? b : a)) : now;
  const pageTotal = months.reduce((n, m) => n + m[measure], 0);
  const monthHead = !atNow
    ? tracked.length
      ? `${plural(pageTotal, word)} in these six months`
      : 'Nothing tracked in these six months'
    : tracked.length < 2
      ? `${plural(now[measure], word)} so far in ${name(now.key)}`
      : best === now
        ? `${name(now.key)} is your best month yet`
        : now[measure] > prev[measure]
          ? `${name(now.key)} has already passed ${name(prev.key)}`
          : `Best month: ${name(best.key)}, ${plural(best[measure], word)}`;
  const monthNote = !atNow
    ? tracked.length && tracked.length < months.length
      ? `Tracking began in ${name(tracked[0].key)}.`
      : tracked.length
        ? ' '
        : 'Months before your first session are left empty, not counted as zero.'
    : best !== now && best[measure] > now[measure]
      ? `${plural(best[measure] - now[measure], word)} more this month takes the top spot.`
      : tracked.length && tracked.length < months.length
        ? `Tracking began in ${name(tracked[0].key)}.`
        : ' ';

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

  const streakHead = s.current ? `${plural(s.current, 'night')} in a row` : 'No streak running';

  return (
    <>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space.sm, flexWrap: 'wrap' }}>
        <Pill label="Calendar view" options={[['month', 'Month'], ['year', 'Year']]} value={mode} onChange={(m) => { setMode(m); setWeek(null); setDay(null); }} />
        <Pill label="Measure in" options={[['pages', 'Pages'], ['sessions', 'Sessions']]} value={measure} onChange={setMeasure} />
      </View>

      <Section first title={first ? `${plural(perDay.size, 'night')} of reading since ${shortDate(first)}` : 'Every night you read lights a square'}>
        <Calendar mode={mode} lens={measure} perDay={measure === 'pages' ? perDay : sessionsPerDay} today={today} first={first} selected={day} onSelect={(d) => setDay(d === day ? null : d)} onWeek={(w) => { setWeek(w); setDay(null); }} />
        {range ? (
          <View style={{ gap: space.xs }}>
            <View style={{ flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: space.sm }}>
              <Text variant="heading" accessibilityRole="header" style={{ flex: 1 }}>
                {rangeHead}
              </Text>
              <Text variant="caption">{daySessions.length ? `${plural(dayTotal.pages, 'page')}${dayTotal.seconds ? `, ${duration(dayTotal.seconds)}` : ''}` : 'None logged'}</Text>
            </View>
            {daySessions.map((l) => {
              const book = lib.books.find((b) => b.id === l.book_id);
              const title = book?.title ?? 'Unknown book';
              return (
                <Row key={l.id} onPress={() => router.push(`/session/${l.id}`)} label={`${title}, ${plural(l.pages, 'page')}`} chevron leading={book ? <Cover book={book} size="s" /> : undefined}>
                  <Text>{title}</Text>
                  <Text variant="caption">{day ? plural(l.pages, 'page') : `${weekdayName(l.date)}, ${plural(l.pages, 'page')}`}</Text>
                </Row>
              );
            })}
          </View>
        ) : (
          <Text variant="caption" center>
            {mode === 'year' ? 'Tap a week, then a day, to see what you read.' : 'Tap a day to see what you read. Swipe for other months.'}
          </Text>
        )}
      </Section>

      {first ? (
        <>
          <Block label="Months" head={monthHead} note={monthNote}>
            <MonthStrip
              months={all.map((m) => ({ key: m.key, value: m[measure], tracked: m.tracked, current: m.current, title: stripTitle(name(m.key), m, m.tracked, measure) }))}
              measure={measure}
              start={start}
              onStart={setStartAt}
              range={span6}
            />
          </Block>
          <Block label="Weeks" head={weekHead} note={`Nights read each week. ${weeks[11].nights >= 3 ? 'Three or more this week: that is a habit.' : `${plural(3 - weeks[11].nights, 'more night')} this week makes three.`}`}>
            <Columns
              label="Nights read per week, last 12 weeks"
              height={70}
              items={weeks.map((w, i) => ({
                value: w.nights, text: String(w.nights), now: w.current, untracked: !w.tracked, label: i % 4 === 3 ? (w.current ? 'Now' : shortDate(w.start)) : ' ',
                title: `Week of ${shortDate(w.start)}: ${w.tracked ? plural(w.nights, 'night') : 'before tracking began'}`,
              }))}
            />
          </Block>
        </>
      ) : null}

      <Block label="Streaks" head={streakHead} note={nudge}>
        <Figures
          items={[
            { label: 'Longest streak', value: String(s.longest) },
            { label: 'Weeks running', value: String(weekStreak(lib.sessions, today)) },
            { label: freq.span >= 30 ? 'Of the last 30 nights' : `Of ${plural(freq.span, 'night')} so far`, value: String(freq.nights) },
          ]}
        />
      </Block>

      {cards.length ? (
        <Block label="Records" head="Your best so far" note={measure === 'pages' ? 'Counted in pages. Switch to Sessions above for sessions.' : 'Counted in sessions.'}>
          <Figures items={cards.map((h) => ({ label: `${h.kicker}, ${h.detail.replace(', and it is this month', ' (this month)')}`, value: h.value.split(' ')[0], unit: h.value.split(' ').slice(1).join(' ') }))} />
        </Block>
      ) : null}

      <BadgeShelf families={['streak', 'nights']} today={today} note="Nights in a row and nights read. Tap one for the story." />
    </>
  );
}

/**
 * A labelled block whose headline and note keep their height, so the page does not jump as they change.
 * The label is the small accent kicker used over headings elsewhere (Goals, the Books view's shelf,
 * Badges), so the headline stays the biggest line, as in every other section.
 */
function Block({ label, head, note, children }: { label: string; head: string; note: string; children: ReactNode }) {
  return (
    <Section>
      <View style={{ gap: 2 }}>
        <Text variant="label" color="accent" accessibilityRole="header">
          {label}
        </Text>
        <View style={{ minHeight: 24 }}>
          <Text variant="heading" numberOfLines={1} adjustsFontSizeToFit>{head}</Text>
        </View>
        <View style={{ minHeight: 36 }}>
          <Text variant="caption" numberOfLines={2}>{note}</Text>
        </View>
      </View>
      {children}
    </Section>
  );
}
