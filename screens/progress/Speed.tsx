import { useRouter } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { Bars, Columns, LineChart } from '../../components/charts';
import { Chips, Segments } from '../../components/controls';
import { Figures, Row, Section } from '../../components/layout';
import { SessionPoint } from '../../components/SessionPoint';
import { Text } from '../../components/Text';
import { monthName, monthShort, shortDate } from '../../lib/dates';
import { clock, duration, paceText, plural } from '../../lib/format';
import { timeOfDay } from '../../lib/insights';
import { useLib } from '../../lib/store';
import { averagePace, records, type Record_ } from '../../lib/stats';
import { bestProgression, bookPaces, comeback, monthly, secondsPerPage, speedChange, thenNow } from '../../lib/trends';
import type { Session } from '../../lib/types';
import { Words } from './Words';

const per10 = (pace: number) => clock(pace * 10);
const rate = (list: Session[]) => 60 / secondsPerPage(list)!;
const point = (l: Session, x: number) => ({ id: l.id, x, y: 60 / l.pace!, label: `${shortDate(l.date)}, ${(60 / l.pace!).toFixed(2)} pages a minute` });

/** Pace in pages (as always), or in words a minute for measured books (Beta). */
export function Speed({ today }: { today: string }) {
  const [unit, setUnit] = useState<'pages' | 'words'>('pages');
  return (
    <>
      <Segments label="Speed in" options={[['pages', 'Pages'], ['words', 'Words · Beta']]} value={unit} onChange={setUnit} />
      {unit === 'pages' ? <PagesSpeed today={today} /> : <Words />}
    </>
  );
}

function PagesSpeed({ today }: { today: string }) {
  const lib = useLib();
  const router = useRouter();
  const [pickAll, setPickAll] = useState<string | null>(null);
  const [pickBook, setPickBook] = useState<string | null>(null);
  const [chartBook, setChartBook] = useState<string | null>(null);

  const r = records(lib.sessions);
  const timed = lib.sessions.filter((l) => l.pace);
  const title = (id: string) => lib.books.find((b) => b.id === id)?.title ?? '';
  const when = (rec: Record_ | null) => (rec ? `${shortDate(rec.lap.date)}, ${title(rec.lap.book_id)}` : 'Not set yet');
  const usual = averagePace(lib.sessions);

  const tn = thenNow(lib.sessions);
  const change = tn?.change ?? 0;
  const length = comeback(lib, today).length;
  const saved = tn ? Math.abs(tn.then - tn.now) * length : 0;
  const story = !tn
    ? timed.length
      ? 'One timed session in. The next one starts the story.'
      : 'Your speed story starts with a lap'
    : change >= 2
      ? `You read ${Math.round(change)}% faster than when you started`
      : change <= -2
        ? `Lately ${Math.round(-change)}% slower than when you started`
        : 'Holding the pace you started with';

  const latest = timed[timed.length - 1];
  const steps = bestProgression(lib.sessions);
  const months = monthly(lib.sessions, today, 12).filter((m) => m.pace);
  const withData = lib.books.filter((b) => timed.some((l) => l.book_id === b.id));
  const book = withData.find((b) => b.id === chartBook) ?? withData.find((b) => b.id === latest?.book_id) ?? withData[0];
  const books = bookPaces(lib);
  const hours = timeOfDay(lib.sessions);
  const quickest = Math.min(...hours.rows.map((x) => x.pace));

  let through = null;
  if (book) {
    const mine = timed.filter((l) => l.book_id === book.id);
    const total = book.total_pages || Math.max(1, ...mine.map((l) => l.end_page || 0));
    let run = 0;
    const points = mine.map((l) => point(l, Math.min(1, (l.end_page ?? (run += l.pages)) / total))).sort((a, b) => a.x - b.x);
    const half = Math.floor(mine.length / 2);
    const diff = half ? (rate(mine.slice(half)) / rate(mine.slice(0, half)) - 1) * 100 : null;
    const head = diff === null ? `One session into ${book.title}` : Math.abs(diff) < 2 ? `Holding steady through ${book.title}` : `${Math.abs(diff).toFixed(0)}% ${diff > 0 ? 'faster' : 'slower'} as ${book.title} went on`;
    through = (
      <Section title={head} note="Pages a minute, by how far in you were.">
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
                { label: 'Then', sub: `first ${plural(tn.k, 'session')}`, width: (Math.min(tn.then, tn.now) / tn.then) * 100, value: `${per10(tn.then)} for 10 pages`, muted: true },
                { label: 'Now', sub: `latest ${plural(tn.k, 'session')}`, width: (Math.min(tn.then, tn.now) / tn.now) * 100, value: `${per10(tn.now)} for 10 pages` },
              ]}
            />
            <Text variant="caption">
              Longer bars are faster.
              {change >= 2 && saved >= 60 ? ` On a ${length}-page book that saves about ${duration(saved)}.` : ''}
              {tn.k < 3 ? ' Early days, so expect this to move.' : ''}
            </Text>
          </>
        ) : (
          <Text color="dim">Two timed sessions are enough to compare where you started with where you are.</Text>
        )}
      </View>

      <Section title="Records">
        <View accessible accessibilityLabel={`Fastest 10 pages: ${r.fastest ? clock(r.fastest.value) : 'not set'}. ${when(r.fastest)}`}>
          <Text variant="display" color="accent">
            {r.fastest ? clock(r.fastest.value) : '-'}
          </Text>
          <Text variant="label" color="ink">
            Fastest 10 pages
          </Text>
          <Text variant="caption">{when(r.fastest)}</Text>
        </View>
        <Figures items={[{ label: 'Best average pace', value: paceText(r.best?.value), unit: 's/page' }, { label: 'Usual pace', value: paceText(usual), unit: 's/page' }]} />
        {r.best ? <Text variant="caption">Best pace set {when(r.best)}.</Text> : null}
      </Section>

      {timed.length ? (
        <Section
          title={timed.length === 1 ? 'One point on the board' : 60 / latest.pace! > rate(timed) ? 'Your latest session beat your average' : 'Your latest session sat under your average'}
          note="Pages a minute, oldest to newest. Higher is faster."
        >
          <LineChart
            points={timed.map((l, i) => point(l, timed.length === 1 ? 0.5 : i / (timed.length - 1)))}
            average={rate(timed)}
            selected={pickAll}
            onSelect={setPickAll}
            edges={timed.length > 1 ? [shortDate(timed[0].date), shortDate(latest.date)] : [shortDate(latest.date)]}
            label="Speed across all sessions"
          />
          <SessionPoint id={pickAll} />
        </Section>
      ) : null}

      {steps.length ? (
        <Section title={steps.length > 1 ? `You have raised your own bar ${['once', 'twice'][steps.length - 2] || `${steps.length - 1} times`}` : 'Your first best is set'} note="Best average pace over 5 pages or more. Lower is faster.">
          <View>
            {[...steps]
              .reverse()
              .slice(0, 5)
              .map((s, i) => (
                <Row key={s.lap.id} onPress={() => router.push(`/session/${s.lap.id}`)} label={`${shortDate(s.lap.date)}: ${paceText(s.pace)} seconds a page`} trailing={<Text variant="title" color={i === 0 ? 'accent' : 'ink'}>{paceText(s.pace)}</Text>} chevron>
                  <Text>{shortDate(s.lap.date)}</Text>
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
