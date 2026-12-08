import { useLocalSearchParams, useRouter } from 'expo-router';
import { Button } from '../components/controls';
import { Figures, Sheet } from '../components/layout';
import { RecapLines } from '../components/RecapLines';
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
  if (!r) return <Sheet title="Logged" />;
  const { session: s, book } = r;
  return (
    <Sheet
      title="Logged"
      subtitle={`${book.title}, pages ${s.start_page} to ${s.end_page}`}
      footer={
        <>
          <Button kind="primary" title="Done" onPress={close} />
          <Button kind="text" icon="note" title="Add a note about tonight" onPress={() => router.push({ pathname: '/note', params: { book: book.id, session: s.id, page: String(s.end_page) } })} />
        </>
      }
    >
      <Figures items={[{ label: 'Pages', value: String(s.pages) }, { label: 'Time', value: s.seconds ? clock(s.seconds) : '-' }, { label: 'Seconds a page', value: paceText(s.pace) }]} />
      <RecapLines lines={r.lines} />
    </Sheet>
  );
}
