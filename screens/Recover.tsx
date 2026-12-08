// The app closed with a timer running. Nothing was lost; ask what to do with it.
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Button } from '../components/controls';
import { Figures, Sheet } from '../components/layout';
import { Text } from '../components/Text';
import { useClose } from '../hooks';
import { discardTimer } from '../lib/actions';
import { timeOfClock, dayOf, shortDate } from '../lib/dates';
import { confirmDestructive } from '../lib/confirm';
import { clock, plural } from '../lib/format';
import { useBook, useStore } from '../lib/store';
import * as T from '../lib/timer';

export default function Recover() {
  const live = useStore((s) => s.live);
  const book = useBook(live?.bookId);
  const router = useRouter();
  const close = useClose();
  const [now] = useState(Date.now);
  if (!live) return <Sheet title="Nothing to recover" />;
  const started = new Date(live.startedAt).toISOString();
  const settle = () => useStore.setState({ recovered: false });

  return (
    <Sheet
      title="You were reading"
      subtitle={`${book?.title ?? 'A book'}, started ${shortDate(dayOf(live.startedAt))} at ${timeOfClock(started)}`}
      footer={
        <>
          <Button kind="primary" title={live.runningSince ? 'Resume the timer' : 'Back to the timer'} onPress={() => { settle(); router.replace('/timer'); }} />
          <Button title="Save it as a session" onPress={() => { settle(); router.replace('/stop'); }} />
          <Button
            kind="danger"
            title="Discard"
            onPress={() => confirmDestructive('Discard this session?', 'Nothing will be logged.', 'Discard session', () => { discardTimer(); close(); })}
          />
        </>
      }
    >
      <Figures items={[{ label: 'On the clock', value: clock(T.sessionMs(live, now) / 1000) }, { label: 'Laps', value: String(live.splits.length) }, { label: 'Started on page', value: String(live.startPage) }]} />
      <Text color="dim">
        {live.runningSince
          ? 'The clock kept counting while the app was closed. If that was not all reading, you can set the real time when you save.'
          : `The timer is paused with ${plural(live.splits.length, 'lap')} saved.`}
      </Text>
    </Sheet>
  );
}
