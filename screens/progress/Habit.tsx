import { useRouter } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { Calendar, type CalendarMode } from '../../components/Calendar';
import { Cover } from '../../components/Cover';
import { MonthStrip, stripName, stripTitle } from '../../components/MonthStrip';
import { Columns } from '../../components/charts';
import { Segments } from '../../components/controls';
import { Figures, Row, Section } from '../../components/layout';
import type { ReactNode } from 'react';
import { Text } from '../../components/Text';
import { longDate, monthName, monthShort, shortDate, weekdayName } from '../../lib/dates';
import { duration, plural } from '../../lib/format';
import { byDay } from '../../lib/insights';
import { useLib } from '../../lib/store';
import { streaks, totals } from '../../lib/stats';
import { habitCards, type Lens } from '../../lib/habit';
import { firstDay, frequency, monthly, shiftMonth, weekly, weekStreak } from '../../lib/trends';
import { radius, space, useColors } from '../../theme';

export function Habit({ today }: { today: string }) {
  const lib = useLib();
  const router = useRouter();
  const c = useColors();
  const [day, setDay] = useState<string | null>(null);
  // One lens for the whole view: what the calendar shades and the months count.
  const [measure, setMeasure] = useState<Lens>('pages');
  const [mode, setMode] = useState<CalendarMode>('month');
  const [startAt, setStartAt] = useState<number | null>(null);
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
  const range = yearOf(months[0].key) === yearOf(months[5].key)
    ? `${monthShort(`${months[0].key}-01`)} to ${monthShort(`${months[5].key}-01`)} ${yearOf(months[5].key)}`
    : `${monthShort(`${months[0].key}-01`)} ${yearOf(months[0].key)} to ${monthShort(`${months[5].key}-01`)} ${yearOf(months[5].key)}`;
  const tracked = months.filter((m) => m.tracked);
  const now = months[months.length - 1];
  const prev = months[months.length - 2];
  const word = measure === 'pages' ? 'page' : 'night';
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

      {cards.length ? (
        <View style={{ gap: space.sm }} accessibilityLabel={`Highlights. ${cards.map((h) => h.text).join(' ')}`}>
          {cards.map((h) => (
            <View key={h.kicker} style={{ flexDirection: 'row', alignItems: 'center', gap: space.md, backgroundColor: c.surface, borderRadius: radius.panel, padding: space.lg, borderLeftWidth: 4, borderLeftColor: c.accent }}>
              <View style={{ flex: 1, gap: 2 }}>
                <Text variant="label">{h.kicker}</Text>
                <Text variant="figure" color="accent" numberOfLines={1} adjustsFontSizeToFit>{h.value}</Text>
              </View>
              <Text variant="caption" style={{ maxWidth: '45%', textAlign: 'right' }}>{h.detail}</Text>
            </View>
          ))}
        </View>
      ) : null}

      <Section title={first ? `${plural(perDay.size, 'night')} of reading since ${shortDate(first)}` : 'Every night you read lights a square'}>
        <Segments label="Calendar view" options={[['month', 'Month'], ['year', 'Year']]} value={mode} onChange={setMode} />
        <Calendar mode={mode} lens={measure} perDay={perDay} today={today} first={first} selected={day} onSelect={(d) => setDay(d === day ? null : d)} />
        {day ? (
          <View>
            <Text variant="heading">{`${weekdayName(day)}, ${longDate(day)}`}</Text>
            <Text variant="caption">{daySessions.length ? `${plural(dayTotal.pages, 'page')}${dayTotal.seconds ? `, ${duration(dayTotal.seconds)}` : ''}` : 'No reading logged'}</Text>
            {daySessions.map((l) => {
              const book = lib.books.find((b) => b.id === l.book_id);
              const title = book?.title ?? 'Unknown book';
              return (
                <Row key={l.id} onPress={() => router.push(`/session/${l.id}`)} label={`${title}, ${plural(l.pages, 'page')}`} chevron leading={book ? <Cover book={book} size="s" /> : undefined}>
                  <Text>{title}</Text>
                  <Text variant="caption">{plural(l.pages, 'page')}</Text>
                </Row>
              );
            })}
          </View>
        ) : (
          <Text variant="caption" center>
            Tap a day to see what you read. Swipe or use the arrows to move through time.
          </Text>
        )}
      </Section>

      {first ? (
        <>
          <Block label="Months" head={monthHead} note={monthNote}>
            <MonthStrip
              months={all.map((m) => ({ key: m.key, value: m[measure], tracked: m.tracked, current: m.current, title: stripTitle(name(m.key), m, m.tracked) }))}
              measure={measure}
              start={start}
              onStart={setStartAt}
              range={range}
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
    </>
  );
}

/** A labelled block whose headline and note keep their height, so the page does not jump as they change. */
function Block({ label, head, note, children }: { label: string; head: string; note: string; children: ReactNode }) {
  return (
    <Section>
      <Text variant="label" accessibilityRole="header">{label}</Text>
      <View style={{ gap: 2 }}>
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
