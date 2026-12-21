// Speed in words a minute (Beta). Only sessions in measured books count, each at its own
// book's words a page, so books of different density compare fairly.
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { Beta } from '../../components/Beta';
import { Bars, LineChart } from '../../components/charts';
import { Figures, Row, Section } from '../../components/layout';
import { SessionPoint } from '../../components/SessionPoint';
import { Text } from '../../components/Text';
import { shortDate } from '../../lib/dates';
import { count, plural } from '../../lib/format';
import { canMeasure } from '../../lib/reader';
import { currentBooks } from '../../lib/stats';
import { useLib } from '../../lib/store';
import { scanText } from '../../lib/words';
import { wordStats, wordsPerPage } from '../../lib/wpm';
import { space } from '../../theme';

const wpmText = (n: number) => count(Math.round(n));

function Headline({ children }: { children: string }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
      <Text variant="title" accessibilityRole="header" style={{ flexShrink: 1 }}>
        {children}
      </Text>
      <Beta />
    </View>
  );
}

export function Words() {
  const lib = useLib();
  const router = useRouter();
  const [pick, setPick] = useState<string | null>(null);
  const s = wordStats(lib);
  const measure = canMeasure();
  const unmeasured = currentBooks(lib).filter((b) => !wordsPerPage(b));

  const toMeasure = unmeasured.length ? (
    <Section title={s.scanned.length ? 'Not measured yet' : 'Measure a book to start'} note={measure ? 'Three photos of pages, counted on this phone.' : 'Measuring books needs the iPhone app.'}>
      <View>
        {unmeasured.slice(0, 4).map((b) => (
          <Row key={b.id} label={measure ? `Measure ${b.title}` : b.title} onPress={measure ? () => router.push(`/measure/${b.id}`) : undefined} chevron={measure}>
            <Text>{b.title}</Text>
            <Text variant="caption">{measure ? 'Scan pages to measure' : 'Not measured'}</Text>
          </Row>
        ))}
      </View>
    </Section>
  ) : null;

  if (!s.scanned.length) {
    return (
      <>
        <View style={{ gap: space.md }}>
          <Headline>Words a minute, once a book is measured</Headline>
          <Text color="dim">Pages hold very different amounts of text from book to book, so seconds a page can't compare a dense hardcover with a paperback. Photograph three pages of a book and its sessions show in words a minute instead.</Text>
        </View>
        {toMeasure}
      </>
    );
  }

  if (!s.sessions.length) {
    return (
      <>
        <View style={{ gap: space.md }}>
          <Headline>{`Measured, now time a session`}</Headline>
          <Text color="dim">A timed session in {s.scanned.map((b) => b.title).join(' or ')} gives your first words a minute.</Text>
        </View>
        {toMeasure}
      </>
    );
  }

  const latest = s.sessions[s.sessions.length - 1];
  const points = s.sessions.map((x, i) => ({ id: x.session.id, x: s.sessions.length === 1 ? 0.5 : i / (s.sessions.length - 1), y: x.wpm, label: `${shortDate(x.session.date)}, ${wpmText(x.wpm)} words a minute` }));

  return (
    <>
      <View style={{ gap: space.md }}>
        <Headline>{`You read about ${wpmText(s.overall!)} words a minute`}</Headline>
        <Figures
          items={[
            { label: 'Overall', value: wpmText(s.overall!), unit: 'wpm', tone: 'accent' },
            { label: 'Best session', value: s.best ? wpmText(s.best.wpm) : '-', unit: 'wpm' },
            { label: 'Latest', value: wpmText(latest.wpm), unit: 'wpm' },
          ]}
        />
        <Text variant="caption">
          From {plural(s.sessions.length, 'timed session')} in {plural(s.scanned.length, 'measured book')}.
          {s.skipped ? ` ${plural(s.skipped, 'session')} in books not measured ${s.skipped === 1 ? 'is' : 'are'} left out.` : ''} Approximate: each book's words a page comes from sample pages.
        </Text>
      </View>

      <Section title={s.sessions.length === 1 ? 'One point on the board' : latest.wpm > s.overall! ? 'Your latest session beat your average' : 'Your latest session sat under your average'} note="Words a minute, oldest to newest. Higher is faster.">
        <LineChart points={points} average={s.overall!} selected={pick} onSelect={setPick} edges={s.sessions.length > 1 ? [shortDate(s.sessions[0].session.date), shortDate(latest.session.date)] : [shortDate(latest.session.date)]} label="Words a minute across sessions" />
        <SessionPoint id={pick} />
      </Section>

      {s.books.length >= 2 ? (
        <Section title={`You move fastest through ${s.books[0].book.title}`} note="Book against book, in words, so page size doesn't count. Longer bars are faster.">
          <Bars rows={s.books.slice(0, 6).map((b) => ({ label: b.book.title, sub: plural(b.sessions, 'session'), width: (b.wpm / s.books[0].wpm) * 100, value: `${wpmText(b.wpm)} wpm` }))} />
        </Section>
      ) : null}

      <Section title="Measured books">
        <View>
          {s.scanned.map((b) => (
            <Row key={b.id} label={`${b.title}, ${scanText(b.meta!.words!)}`} onPress={() => router.push(`/book/${b.id}`)} chevron>
              <Text>{b.title}</Text>
              <Text variant="caption">{scanText(b.meta!.words!)}</Text>
            </Row>
          ))}
        </View>
      </Section>

      {toMeasure}
    </>
  );
}
