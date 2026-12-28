import { useLocalSearchParams, useRouter } from 'expo-router';
import { Button } from '../components/controls';
import { Sheet } from '../components/layout';
import { SessionSummary, SummaryFigures } from '../components/SessionSummary';
import { askForReview } from '../lib/askReview';
import { newlyEarned } from '../lib/badges';
import { useClose } from '../hooks';
import { clock, paceText } from '../lib/format';
import { recap } from '../lib/insights';
import { useStore } from '../lib/store';

export default function Recap() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const lib = useStore((s) => s.lib);
  const before = useStore((s) => s.before);
  const router = useRouter();
  const close = useClose();
  const r = recap(before ?? lib, lib, id);
  if (!r) return <Sheet title="Logged" hero />;
  const { session: s, book } = r;
  // Badges this session earned, worked out by comparing the library before and after it.
  const fresh = before ? newlyEarned(before, lib) : [];
  // The page range is in the figures below; the line under the title says how far the book moved.
  const subtitle = r.progress ? `${book.title}, ${r.progress.from}% to ${r.progress.to}%` : book.title;
  const done = () => {
    close();
    askForReview(id);
  };
  return (
    <Sheet
      hero
      title="Logged"
      subtitle={subtitle}
      footer={
        <>
          <Button kind="primary" title="Done" onPress={done} />
          <Button kind="text" icon="note" title="Add a note about tonight" onPress={() => router.push({ pathname: '/note', params: { book: book.id, session: s.id, page: String(s.end_page) } })} />
        </>
      }
    >
      <SummaryFigures items={[{ label: 'Pages', value: String(s.pages) }, { label: 'Time', value: s.seconds ? clock(s.seconds) : '-' }, { label: 'Seconds a page', value: paceText(s.pace) }]} />
      <SessionSummary summary={r} fresh={fresh} book={book} />
    </Sheet>
  );
}
