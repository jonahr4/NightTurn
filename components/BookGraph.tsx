// The graph on a book's page: its speed, or how far through it each reading day got.
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { bookProgress, FINISH, speedPoints } from '../lib/bookProgress';
import { longDate, shortDate } from '../lib/dates';
import { plural } from '../lib/format';
import { finishBasis, type Forecast } from '../lib/insights';
import { totals } from '../lib/stats';
import type { Book, Session } from '../lib/types';
import { space, useColors } from '../theme';
import { LineChart, ProgressChart } from './charts';
import { Button, Segments } from './controls';
import { Section } from './layout';
import { leftRule } from './rule';
import { SessionPoint } from './SessionPoint';
import { Text } from './Text';

type GraphView = 'speed' | 'progress';
const SPEED: [GraphView, string] = ['speed', 'Speed'];
const PROGRESS: [GraphView, string] = ['progress', 'Progress'];

/** Under the progress graph, once something on it is tapped: a day read, or the line to the finish. */
function Detail({ title, text }: { title: string; text: string }) {
  const c = useColors();
  return (
    <View style={[leftRule(c), { gap: 2 }]} accessible>
      <Text variant="label" color="ink">
        {title}
      </Text>
      <Text variant="caption">{text}</Text>
    </View>
  );
}

/** `forecast` is the same one the page's Finish line section reads out. */
export function BookGraph({ book, sessions, today, forecast }: { book: Book; sessions: Session[]; today: string; forecast: Forecast | null }) {
  const router = useRouter();
  const [chosen, setChosen] = useState<GraphView | null>(null);
  const [pick, setPick] = useState<string | null>(null);
  const [day, setDay] = useState<string | null>(null);

  const timed = sessions.filter((s) => s.pace);
  // A book being read puts Progress first and opens on it. Any other book opens on Speed once it has the two timed sessions Speed needs.
  const reading = book.shelf === 'current';
  const view = chosen ?? (!reading && timed.length >= 2 ? 'speed' : 'progress');
  const picker = <Segments label="Graph" options={reading ? [PROGRESS, SPEED] : [SPEED, PROGRESS]} value={view} onChange={setChosen} />;

  if (view === 'speed') {
    if (timed.length < 2) {
      return (
        <Section title="Speed through the book">
          {picker}
          <Text color="dim">Two timed sessions in this book are enough to draw your speed.</Text>
        </Section>
      );
    }
    const half = Math.floor(timed.length / 2);
    const rate = (list: Session[]) => totals(list).pages / totals(list).seconds;
    const change = (rate(timed.slice(half)) / rate(timed.slice(0, half)) - 1) * 100;
    const words = Math.abs(change) < 2 ? 'Holding steady through this book' : `${Math.abs(change).toFixed(0)}% ${change > 0 ? 'faster' : 'slower'} lately than when you started it`;
    const points = speedPoints(book, sessions).map(({ session: s, x }) => ({ id: s.id, x, y: 60 / s.pace!, label: `${shortDate(s.date)}, ${(60 / s.pace!).toFixed(2)} pages a minute` }));
    return (
      <Section title={words} note="Pages a minute, by where each session began.">
        {picker}
        {/* Without a page count the right edge is only the furthest page so far, so percents would be wrong. */}
        <LineChart points={points} average={rate(timed) * 60} selected={pick} onSelect={setPick} edges={['Start', 'Halfway', 'End']} label="Speed through the book" percents={book.total_pages > 0} />
        {/* The page is this book's own, so no cover. */}
        <SessionPoint id={pick} cover={false} />
      </Section>
    );
  }

  const progress = bookProgress(book, sessions, today, forecast?.date);
  if (!progress) {
    return (
      <Section title="Progress through the book">
        {picker}
        {sessions.length ? (
          <>
            <Text color="dim">Progress is a percent of the book, so it needs the page count of your copy.</Text>
            <Button title="Add the page count" onPress={() => router.push(`/pages/${book.id}`)} style={{ marginTop: space.xs }} />
          </>
        ) : (
          <Text color="dim">{book.shelf === 'read' ? 'No sessions were logged for this book, so there are no days to show.' : 'No reading logged yet. Each day you read adds a dot here.'}</Text>
        )}
      </Section>
    );
  }
  const { end, days, finishedOn, expected } = progress;
  const picked = days.find((d) => d.date === day);
  const finish = expected ? finishBasis(forecast, today) : null;
  const atEnd = expected || (book.shelf === 'read' && book.finished === end) ? 'Finish' : end === today ? 'Today' : 'Last session';
  return (
    <Section title={`You read this on ${plural(days.length, 'day')}`} note={`How far in you were at the end of each day you read.${finishedOn ? ' The ring is the day you finished.' : ''}`}>
      {picker}
      <ProgressChart progress={progress} selected={day} onSelect={setDay} edges={['Start', atEnd]} finish={finish?.when} label="Progress through the book" />
      {picked ? <Detail title={`${longDate(picked.date)}: ${picked.fromPercent}% to ${picked.percent}%`} text={`${plural(picked.pages, 'page')} in ${plural(picked.sessions, 'session')}`} /> : null}
      {finish && day === FINISH ? <Detail title={finish.when} text={finish.why} /> : null}
    </Section>
  );
}
