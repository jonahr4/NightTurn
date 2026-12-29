// The graph on a book's page: its speed, or how far through it each reading day got.
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { bookProgress, placeSessions, type ReadingDay } from '../lib/bookProgress';
import { longDate, shortDate } from '../lib/dates';
import { plural } from '../lib/format';
import { totals } from '../lib/stats';
import type { Book, Session } from '../lib/types';
import { space } from '../theme';
import { LineChart, ProgressChart } from './charts';
import { Button, Segments } from './controls';
import { Section } from './layout';
import { SessionPoint } from './SessionPoint';
import { Text } from './Text';

type GraphView = 'speed' | 'progress';
const VIEWS: [GraphView, string][] = [
  ['speed', 'Speed'],
  ['progress', 'Progress'],
];

/** The day under the graph, once its dot is tapped. */
function DayPoint({ day }: { day: ReadingDay | undefined }) {
  if (!day) return <Text variant="caption" center>Tap a dot to see that day.</Text>;
  return (
    <View style={{ gap: 2 }} accessible>
      <Text variant="label" color="ink">
        {longDate(day.date)}: {day.fromPercent}% to {day.percent}%
      </Text>
      <Text variant="caption">
        {plural(day.pages, 'page')} in {plural(day.sessions, 'session')}
      </Text>
    </View>
  );
}

export function BookGraph({ book, sessions, today }: { book: Book; sessions: Session[]; today: string }) {
  const router = useRouter();
  const [chosen, setChosen] = useState<GraphView | null>(null);
  const [pick, setPick] = useState<string | null>(null);
  const [day, setDay] = useState<string | null>(null);

  const timed = sessions.filter((s) => s.pace);
  // Speed needs two timed sessions. Until then the page opens on Progress, which needs one of any kind.
  const view = chosen ?? (timed.length >= 2 ? 'speed' : 'progress');
  const picker = <Segments label="Graph" options={VIEWS} value={view} onChange={setChosen} />;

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
    const placed = placeSessions(sessions);
    const span = book.total_pages || Math.max(1, ...timed.map((s) => placed.get(s.id)!.to));
    const points = timed
      .map((s) => ({ id: s.id, x: Math.min(1, placed.get(s.id)!.to / span), y: 60 / s.pace!, label: `${shortDate(s.date)}, ${(60 / s.pace!).toFixed(2)} pages a minute` }))
      .sort((a, b) => a.x - b.x);
    return (
      <Section title={words} note="Pages a minute, by how far in you were. Higher is faster.">
        {picker}
        {/* Without a page count the right edge is only the furthest page so far, so percents would be wrong. */}
        <LineChart points={points} average={rate(timed) * 60} selected={pick} onSelect={setPick} edges={['Start', 'Halfway', 'End']} label="Speed through the book" percents={book.total_pages > 0} />
        <SessionPoint id={pick} />
      </Section>
    );
  }

  const progress = bookProgress(book, sessions, today);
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
  const { start, end, days, finishedOn } = progress;
  const date = start.slice(0, 4) === end.slice(0, 4) ? shortDate : longDate;
  const last = end === today ? `Today, ${date(end)}` : date(end);
  return (
    <Section title={`You read this on ${plural(days.length, 'day')}`} note={`How far in you were at the end of each day you read.${finishedOn ? ' The ring is the day you finished.' : ''}`}>
      {picker}
      <ProgressChart progress={progress} selected={day} onSelect={setDay} edges={start === end ? [last] : [date(start), last]} label="Progress through the book" />
      <DayPoint day={days.find((d) => d.date === day)} />
    </Section>
  );
}
