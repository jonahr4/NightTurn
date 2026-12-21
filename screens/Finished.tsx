import { useLocalSearchParams, useRouter } from 'expo-router';
import { View } from 'react-native';
import { Button, Stars } from '../components/controls';
import { Cover } from '../components/Cover';
import { Row, Section, Sheet } from '../components/layout';
import { RecapLines, StreakNote } from '../components/RecapLines';
import { Text } from '../components/Text';
import { useClose } from '../hooks';
import { dayOf, shortDate } from '../lib/dates';
import { updateBook } from '../lib/db/write';
import { duration, plural } from '../lib/format';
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
  if (!book) return <Sheet title="Finished" />;
  const t = totals(lib.sessions.filter((l) => l.book_id === id));
  const inSeries = nextInSeries(lib, book);
  const next = inSeries ?? lib.books.find((b) => b.shelf === 'want');
  const r = session && before ? recap(before, lib, session) : null;
  const lines = r?.lines ?? [];
  const go = (path: '/discover' | `/book/${string}`) => {
    router.dismissAll();
    router.push(path);
  };

  return (
    <Sheet title="You finished it" subtitle={`${book.title}, ${shortDate(book.finished || dayOf())}`} footer={<Button kind="primary" title="Done" onPress={close} />}>
      <View style={{ alignItems: 'center', gap: space.md }}>
        <Cover book={book} size="xl" />
        {t.sessions ? (
          <Text color="dim" center>
            {plural(t.sessions, 'session')}, {plural(t.pages, 'page')}, {duration(t.seconds)} timed.
          </Text>
        ) : null}
        <Text variant="label">How was it?</Text>
        <Stars rating={book.rating} onChange={(rating) => act((db) => updateBook(db, book.id, { rating }))} />
      </View>
      {r?.streak ? <StreakNote streak={r.streak} today={dayOf()} /> : null}
      <RecapLines lines={lines} />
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
