import { useRouter } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { Bars, Columns, LineChart } from '../../components/charts';
import { Chips } from '../../components/controls';
import { Icon } from '../../components/Icon';
import { Figures, Row, Section } from '../../components/layout';
import { Pill } from '../../components/Pill';
import { Press } from '../../components/Press';
import { SessionPoint } from '../../components/SessionPoint';
import { Text } from '../../components/Text';
import { monthName, monthShort, shortDate } from '../../lib/dates';
import { clock, duration, paceText, plural } from '../../lib/format';
import { timeOfDay } from '../../lib/insights';
import { comparedLine, countWord, rereadNote, thenNowTitle } from '../../lib/speedWords';
import { useLib } from '../../lib/store';
import { averagePace, records, type Record_ } from '../../lib/stats';
import { bestProgression, bookPaces, chronological, comeback, monthly, secondsPerPage, speedChange, thenNow } from '../../lib/trends';
import type { Session } from '../../lib/types';
import { useColors } from '../../theme';
import { Words } from './Words';

const per10 = (pace: number) => clock(pace * 10);
const rate = (list: Session[]) => 60 / secondsPerPage(list)!;
const point = (l: Session, x: number) => ({ id: l.id, x, y: 60 / l.pace!, label: `${shortDate(l.date)}, ${(60 / l.pace!).toFixed(2)} pages a minute` });

/** Pace in pages (as always), or in words a minute for measured books (Beta). */
export function Speed({ today }: { today: string }) {
  const [unit, setUnit] = useState<'pages' | 'words'>('pages');
  return (
    <>
      {/* The same small pill as Habit's Pages | Sessions; the bottom bar keeps the full-width control.
          Every words headline carries its own Beta tag. */}
      <View style={{ flexDirection: 'row' }}>
        <Pill label="Speed in" options={[['pages', 'Pages'], ['words', 'Words']]} value={unit} onChange={setUnit} />
      </View>
      {unit === 'pages' ? <PagesSpeed today={today} /> : <Words />}
    </>
  );
}

function PagesSpeed({ today }: { today: string }) {
  const lib = useLib();
  const router = useRouter();
  const c = useColors();
  const [pickAll, setPickAll] = useState<string | null>(null);
  const [pickBook, setPickBook] = useState<string | null>(null);
  const [chartBook, setChartBook] = useState<string | null>(null);

  const r = records(lib.sessions);
  const timed = chronological(lib.sessions).filter((l) => l.pace);
  const title = (id: string) => lib.books.find((b) => b.id === id)?.title ?? '';
  const when = (rec: Record_ | null) => (rec ? `${shortDate(rec.lap.date)}, ${title(rec.lap.book_id)}` : 'Not set yet');
  const usual = averagePace(lib.sessions);

  const latest = timed[timed.length - 1];
  const withData = lib.books.filter((b) => timed.some((l) => l.book_id === b.id));
  const book = withData.find((b) => b.id === chartBook) ?? withData.find((b) => b.id === latest?.book_id) ?? withData[0];
  const tn = book ? thenNow(lib.sessions, book.id, book.total_pages) : null;
  const change = tn?.change ?? 0;
  const length = comeback(lib, today).length;
  const saved = tn ? Math.abs(tn.then - tn.now) * length : 0;
  const story = !tn
    ? timed.length
      ? `One timed session in ${book!.title}. The next one starts its story.`
      : 'Your speed story starts with a lap'
    : thenNowTitle({ k: tn.k, change }, book!.title);

  const steps = bestProgression(lib.sessions);
  const months = monthly(lib.sessions, today, 12).filter((m) => m.pace);
  const books = bookPaces(lib);
  const hours = timeOfDay(lib.sessions);
  const quickest = Math.min(...hours.rows.map((x) => x.pace));

  let through = null;
  if (book) {
    const mine = timed.filter((l) => l.book_id === book.id);
    const total = book.total_pages || Math.max(1, ...mine.map((l) => l.end_page || 0));
    let run = 0;
    const points = mine.map((l) => point(l, Math.min(1, (l.end_page ?? (run += l.pages)) / total))).sort((a, b) => a.x - b.x);
    through = (
      <Section title={`Speed through ${book.title}`} note="Pages a minute, by how far in you were.">
        {withData.length > 1 ? <Chips options={withData.map((b) => [b.id, b.title])} value={book.id} onChange={(id) => { setChartBook(id); setPickBook(null); }} /> : null}
        <LineChart points={points} average={rate(mine)} selected={pickBook} onSelect={setPickBook} edges={['Start', 'Halfway', 'End']} label={`Speed through ${book.title}`} />
        <SessionPoint id={mine.some((l) => l.id === pickBook) ? pickBook : null} />
      </Section>
    );
  }

  return (
    <>
      <View style={{ gap: 12 }}>
        <Text variant="title" accessibilityRole="header" color={change >= 2 ? 'good' : 'ink'}>
          {story}
        </Text>
        {tn ? (
          <>
            <Bars
              rows={[
                { label: 'Then', sub: tn.k === 1 ? 'first session' : `first ${countWord(tn.k)} sessions`, width: (Math.min(tn.then, tn.now) / tn.then) * 100, value: `${per10(tn.then)} for 10 pages`, muted: true },
                { label: 'Now', sub: tn.k === 1 ? 'last session' : `last ${countWord(tn.k)} sessions`, width: (Math.min(tn.then, tn.now) / tn.now) * 100, value: `${per10(tn.now)} for 10 pages` },
              ]}
            />
            <Text variant="caption">
              {comparedLine(tn)} Longer bars are faster.
              {change >= 2 && saved >= 60 ? ` On a ${length}-page book that saves about ${duration(saved)}.` : ''}
              {tn.k < 3 ? ' Early days, so expect this to move.' : ''}
            </Text>
            {rereadNote(tn) ? <Text variant="caption">{rereadNote(tn)}</Text> : null}
          </>
        ) : (
          <Text color="dim">{book ? `Two timed sessions in ${book.title} are enough to compare where you started with where you are in it.` : 'Two timed sessions in one book are enough to compare where you started with where you are.'}</Text>
        )}
      </View>

      <Section title="Records">
        <Press
          accessibilityLabel={`Fastest 10 pages: ${r.fastest ? clock(r.fastest.value) : 'not set'}. ${when(r.fastest)}${r.fastest ? '. Opens the session' : ''}`}
          onPress={r.fastest ? () => router.push(`/session/${r.fastest!.lap.id}`) : undefined}
          scale={0.985}
          style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}
        >
          <View style={{ flex: 1 }}>
            <Text variant="display" color="accent">
              {r.fastest ? clock(r.fastest.value) : '-'}
            </Text>
            <Text variant="label" color="ink">
              Fastest 10 pages
            </Text>
            <Text variant="caption">{r.fastest ? `In one lap, ${when(r.fastest)}` : when(r.fastest)}</Text>
          </View>
          {r.fastest ? <Icon name="chevron" size={13} color={c.dim} /> : null}
        </Press>
        <Figures items={[{ label: 'Best session pace', value: paceText(r.best?.value), unit: 's/page' }, { label: 'Usual pace', value: paceText(usual), unit: 's/page' }]} />
        {r.best ? (
          <Row onPress={() => router.push(`/session/${r.best!.lap.id}`)} label={`Best session: ${paceText(r.best.value)} seconds a page, ${when(r.best)}. Opens the session`} chevron>
            <Text>Best session</Text>
            <Text variant="caption">
              {when(r.best)}, {plural(r.best.lap.pages, 'page')} in {clock(r.best.lap.seconds!)}
            </Text>
          </Row>
        ) : null}
      </Section>

      {timed.length ? (
        <Section
          title={timed.length === 1 ? 'One point on the board' : 60 / latest.pace! > rate(timed) ? 'Your latest session beat your average' : 'Your latest session sat under your average'}
          note="Pages a minute, oldest to newest. Higher is faster."
        >
          <LineChart
            points={timed.map((l, i) => point(l, timed.length === 1 ? 0.5 : i / (timed.length - 1)))}
            average={rate(timed)}
            selected={pickAll ?? latest.id}
            onSelect={setPickAll}
            edges={timed.length > 1 ? [shortDate(timed[0].date), shortDate(latest.date)] : [shortDate(latest.date)]}
            label="Speed across all sessions"
          />
          <SessionPoint id={pickAll ?? latest.id} />
        </Section>
      ) : null}

      {steps.length ? (
        <Section title={steps.length > 1 ? `You have raised your own bar ${['once', 'twice'][steps.length - 2] || `${steps.length - 1} times`}` : 'Your first best is set'} note="Best average pace over 5 pages or more. Lower is faster.">
          <View>
            {[...steps]
              .reverse()
              .slice(0, 5)
              .map((s, i) => (
                <Row key={s.lap.id} onPress={() => router.push(`/session/${s.lap.id}`)} label={`${shortDate(s.lap.date)}, ${title(s.lap.book_id)}: ${paceText(s.pace)} seconds a page`} trailing={<Text variant="title" color={i === 0 ? 'accent' : 'ink'}>{paceText(s.pace)}</Text>} chevron>
                  <Text>
                    {shortDate(s.lap.date)}, {title(s.lap.book_id)}
                  </Text>
                  <Text variant="caption">{i === 0 ? 'Standing best' : s === steps[0] ? 'First mark' : 'New best'}</Text>
                </Row>
              ))}
          </View>
        </Section>
      ) : null}

      {months.length >= 2
        ? (() => {
            const a = months[months.length - 2];
            const b = months[months.length - 1];
            const diff = speedChange(a.pace, b.pace)!;
            const name = (key: string) => monthName(`${key}-01`);
            return (
              <Section title={Math.abs(diff) < 2 ? `${name(b.key)} is level with ${name(a.key)}` : `${name(b.key)} is ${Math.round(Math.abs(diff))}% ${diff > 0 ? 'faster' : 'slower'} than ${name(a.key)}`} note="Pages a minute. Taller is faster.">
                <Columns
                  label="Pages a minute by month"
                  items={months.slice(-6).map((m) => ({ value: 60 / m.pace!, text: (60 / m.pace!).toFixed(2), label: monthShort(`${m.key}-01`), now: m === b, title: `${name(m.key)}: ${(60 / m.pace!).toFixed(2)} pages a minute` }))}
                />
              </Section>
            );
          })()
        : null}

      {through}

      {books.length >= 2 ? (
        <Section title={`You move fastest through ${books[0].book.title}`} note="Book against book. Longer bars are faster.">
          <Bars rows={books.slice(0, 6).map((b) => ({ label: b.book.title, sub: plural(b.sessions, 'session'), width: (books[0].pace / b.pace) * 100, value: `${paceText(b.pace)} s/page` }))} />
        </Section>
      ) : null}

      {hours.rows.length ? (
        <Section title={hours.best ? `You read fastest ${hours.best.label}` : 'No favourite hour yet'} note={hours.best ? undefined : 'Two sessions each at two different times will settle it.'}>
          <Bars rows={hours.rows.map((x) => ({ label: `${x.label[0].toUpperCase()}${x.label.slice(1)}`, sub: plural(x.sessions, 'session'), width: (quickest / x.pace) * 100, value: `${paceText(x.pace)} s/page` }))} />
        </Section>
      ) : null}
    </>
  );
}
