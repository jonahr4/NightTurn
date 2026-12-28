import { useLocalSearchParams, useRouter } from 'expo-router';
import { View } from 'react-native';
import { Button, Stars } from '../components/controls';
import { Cover } from '../components/Cover';
import { Row, Section, Sheet } from '../components/layout';
import { SessionSummary, SummaryFigures } from '../components/SessionSummary';
import { Text } from '../components/Text';
import { useClose } from '../hooks';
import { askForReview } from '../lib/askReview';
import { newlyEarned } from '../lib/badges';
import { dayOf, shortDate } from '../lib/dates';
import { updateBook } from '../lib/db/write';
import { duration } from '../lib/format';
import { nextInSeries, recap } from '../lib/insights';
import { act, useStore } from '../lib/store';
import { totals } from '../lib/stats';
import { space } from '../theme';

export default function Finished() {
  const { id, session } = useLocalSearchParams<{ id: string; session?: string }>();
  const lib = useStore((s) => s.lib);
  const before = useStore((s) => s.before);
  const router = useRouter();
  const close = useClose();
  const book = lib.books.find((b) => b.id === id);
  if (!book) return <Sheet title="Finished" hero />;
  const t = totals(lib.sessions.filter((l) => l.book_id === id));
  const inSeries = nextInSeries(lib, book);
  const next = inSeries ?? lib.books.find((b) => b.shelf === 'want');
  const r = session && before ? recap(before, lib, session) : null;
  const fresh = session && before ? newlyEarned(before, lib) : [];
  const done = () => {
    close();
    askForReview(session);
  };
  const go = (path: '/discover' | `/book/${string}`) => {
    router.dismissAll();
    router.push(path);
  };

  return (
    <Sheet hero title="You finished it" subtitle={`${book.title}, ${shortDate(book.finished || dayOf())}`} footer={<Button kind="primary" title="Done" onPress={done} />}>
      <View style={{ alignItems: 'center', gap: space.md }}>
        <Cover book={book} size="xl" />
        <Text variant="label">How was it?</Text>
        <Stars rating={book.rating} onChange={(rating) => act((db) => updateBook(db, book.id, { rating }))} />
      </View>
      {/* The same row of figures as Logged, here for the whole book. */}
      {t.sessions ? <SummaryFigures items={[{ label: t.sessions === 1 ? 'Session' : 'Sessions', value: String(t.sessions) }, { label: 'Pages', value: String(t.pages) }, { label: 'Timed', value: t.seconds ? duration(t.seconds) : '-' }]} /> : null}
      <SessionSummary summary={r} fresh={fresh} book={book} />
      <Section title={next ? (inSeries ? 'Up next in the series' : 'Up next on your list') : 'What next?'}>
        {next ? (
          <Row leading={<Cover book={next} size="m" />} onPress={() => go(`/book/${next.id}`)} label={`${next.title} by ${next.author}`} chevron>
            <Text variant="heading">{next.title}</Text>
            <Text variant="caption">{next.author}</Text>
          </Row>
        ) : (
          <Button title="Find the next one" icon="search" onPress={() => go('/discover')} />
        )}
      </Section>
    </Sheet>
  );
}
