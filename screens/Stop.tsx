import { useRouter } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { View } from 'react-native';
import { Button, Field } from '../components/controls';
import { OptionList } from '../components/OptionList';
import { PageField, pageValue, readPage } from '../components/forms';
import { Sheet } from '../components/layout';
import { Text } from '../components/Text';
import { useAttempt, useClose } from '../hooks';
import { pauseTimer, resumeTimer, stopTimer } from '../lib/actions';
import { clock, parseClock, parsePage, plural } from '../lib/format';
import { useBook, useStore } from '../lib/store';
import * as T from '../lib/timer';
import { space } from '../theme';

export default function Stop() {
  const live = useStore((s) => s.live);
  const book = useBook(live?.bookId);
  const router = useRouter();
  const close = useClose();
  const { error, attempt } = useAttempt();
  const [end, setEnd] = useState(pageValue(null));
  const [time, setTime] = useState('');
  const [timeOpen, setTimeOpen] = useState(false);
  const [now] = useState(Date.now);
  const wasRunning = useRef(false);

  // The clock stops while the page is being typed. Backing out starts it again.
  useEffect(() => {
    wasRunning.current = !!useStore.getState().live?.runningSince;
    if (wasRunning.current) pauseTimer();
    return () => {
      if (wasRunning.current && useStore.getState().live) resumeTimer();
    };
  }, []);

  if (!live) return <Sheet title="No timer running" />;

  const total = book?.total_pages ?? 0;
  const page = parsePage(end.text, end.unit, total);
  const override = time.trim() ? parseClock(time) : null;
  const built = page !== null && page > live.startPage ? T.preview(live, page, now) : null;
  const seconds = override ?? built?.seconds ?? 0;
  const tail = T.lapMs(live, now) / 1000;
  // A running lap far longer than usual usually means sleep, not slow reading.
  const dozed = !!live.par && tail > 900 && tail > live.par * live.lapPages * 4;
  const tooLong = !!built && built.seconds > 86400;
  const suggestions = T.stopSuggestions(live, total, now);

  const log = () =>
    attempt(() => {
      const to = readPage(end, total, 'Stopping page');
      if (to <= live.startPage) throw new Error(`You started on page ${live.startPage}. If you read nothing, keep reading or discard the session.`);
      if (time.trim() && !override) throw new Error('Time looks like 25:30, or 1:05:00.');
      wasRunning.current = false;
      const result = stopTimer(to, override, now);
      router.dismissAll();
      router.push(result.finished ? { pathname: '/finished/[id]', params: { id: result.bookId, session: result.sessionId } } : { pathname: '/recap/[id]', params: { id: result.sessionId } });
    });

  return (
    <Sheet
      title="Where did you stop?"
      subtitle={`Started on page ${live.startPage}. ${plural(live.splits.length, 'lap')} recorded.`}
      closeLabel="Keep reading"
      footer={
        <>
          {error ? (
            <Text color="bad" accessibilityLiveRegion="polite">
              {error}
            </Text>
          ) : null}
          <Button kind="primary" title="Log session" onPress={log} />
          <Button kind="text" title="Keep reading" onPress={close} />
        </>
      }
    >
      <PageField label="Stopped on" value={end} onChange={setEnd} total={total} autoFocus />
      {suggestions.length ? <OptionList options={suggestions.map((s) => [String(s.page), `Page ${s.page}, ${s.label}`])} value={end.unit === 'page' ? end.text : null} onChange={(p) => setEnd(pageValue(Number(p)))} /> : null}
      <Text variant="heading" accessibilityLiveRegion="polite">
        {built
          ? `${plural(built.pages, 'page')} in ${clock(seconds)}, ${(seconds / built.pages).toFixed(1)} s/page`
          : page === null
            ? 'Enter the page you reached.'
            : `Must be after page ${live.startPage}.`}
      </Text>
      {dozed || tooLong ? <Text color="bad">The last lap has run for {clock(tail)}. If you dozed off, set the real reading time below.</Text> : null}
      {timeOpen || dozed || tooLong ? (
        <View style={{ gap: space.xs }}>
          <Field label="Total reading time" value={time} onChangeText={setTime} placeholder={built ? clock(built.seconds) : '25:00'} keyboardType="numbers-and-punctuation" hint="Minutes:seconds. Leave empty to keep the timer. Changing it drops the lap splits." />
        </View>
      ) : (
        <Button kind="text" title="Time looks wrong?" onPress={() => setTimeOpen(true)} style={{ alignSelf: 'flex-start' }} />
      )}
    </Sheet>
  );
}
