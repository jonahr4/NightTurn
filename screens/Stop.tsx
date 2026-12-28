import { useRouter } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Button, Field } from '../components/controls';
import { Icon } from '../components/Icon';
import { Press } from '../components/Press';
import { PageField, pageValue, readPage, type PageValue } from '../components/forms';
import { Sheet } from '../components/layout';
import { Text } from '../components/Text';
import { useAttempt, useClose } from '../hooks';
import { pauseTimer, resumeTimer, stopTimer } from '../lib/actions';
import { clock, paceWithUnit, parseClock, parsePage, plural } from '../lib/format';
import { pageOfPercent, percentAt, percentPicks, spanWords } from '../lib/laps';
import { useBook, useStore } from '../lib/store';
import * as T from '../lib/timer';
import { haptic } from '../lib/haptics';
import { radius, space, useColors } from '../theme';

export default function Stop() {
  const live = useStore((s) => s.live);
  const book = useBook(live?.bookId);
  const router = useRouter();
  const close = useClose();
  const { error, attempt } = useAttempt();
  const [end, setEnd] = useState<PageValue>(() => {
    const at = live && T.inPercent(live, book?.total_pages ?? 0);
    return at ? { text: '', unit: 'percent' } : pageValue(null);
  });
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
  // After percent laps this screen speaks percent too, and still logs the page underneath.
  const percent = T.inPercent(live, total);
  const suggestions = T.stopSuggestions(live, total, now);
  const picks = percent ? percentPicks(suggestions, total) : [];
  const page = percent && end.unit === 'percent' ? pageOfPercent(end.text, picks, total) : parsePage(end.text, end.unit, total);
  const started = percent ? `${percentAt(live.startPage, total)}%` : `page ${live.startPage}`;
  const override = time.trim() ? parseClock(time) : null;
  const built = page !== null && page > live.startPage ? T.preview(live, page, now) : null;
  const seconds = override ?? built?.seconds ?? 0;
  const tail = T.lapMs(live, now) / 1000;
  // A running lap far longer than usual usually means sleep, not slow reading.
  const dozed = !!live.par && tail > 900 && tail > live.par * T.lapSize(live, total) * 4;
  const tooLong = !!built && built.seconds > 86400;

  const log = () =>
    attempt(() => {
      const to = page ?? readPage(end, total, 'Stopping page');
      if (to <= live.startPage) throw new Error(`You started ${percent ? 'at' : 'on'} ${started}. If you read nothing, keep reading or discard the session.`);
      if (time.trim() && !override) throw new Error('Time looks like 25:30, or 1:05:00.');
      wasRunning.current = false;
      const result = stopTimer(to, override, now);
      router.dismissAll();
      router.push(result.finished ? { pathname: '/finished/[id]', params: { id: result.bookId, session: result.sessionId } } : { pathname: '/recap/[id]', params: { id: result.sessionId } });
    });

  return (
    <Sheet
      title="Where did you stop?"
      subtitle={`Started ${percent ? 'at' : 'on'} ${started}. ${plural(live.splits.length, 'lap')} recorded.`}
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
      <PageField label="Stopped on" value={end} onChange={setEnd} total={total} page={page} autoFocus />
      {percent && picks.length ? (
        <QuickPicks picks={picks} chosen={page} onPick={(p, text) => setEnd(end.unit === 'percent' && text ? { text, unit: 'percent' } : pageValue(p))} />
      ) : suggestions.length ? <QuickPicks picks={suggestions} chosen={end.unit === 'page' ? Number(end.text) : null} onPick={(p) => setEnd(pageValue(p))} /> : null}
      <Text variant="heading" accessibilityLiveRegion="polite">
        {built
          ? `${percent ? `${spanWords(live.startPage, page!, total)}, ` : ''}${plural(built.pages, 'page')} in ${clock(seconds)}, ${paceWithUnit(seconds / built.pages)}`
          : page === null
            ? `Enter the ${percent && end.unit === 'percent' ? 'percent' : 'page'} you reached.`
            : `Must be after ${started}.`}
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

/**
 * One-tap pages, under the field they fill. Each row leads with the page number, big, then says in
 * words why it is offered, with a round mark on the right that fills in when it is the page chosen.
 */
function QuickPicks({ picks, chosen, onPick }: { picks: { page: number; label: string; text?: string }[]; chosen: number | null; onPick: (page: number, text?: string) => void }) {
  const c = useColors();
  return (
    <View style={{ gap: space.xs }}>
      <Text variant="label">Quick picks</Text>
      <View accessibilityRole="radiogroup" accessibilityLabel="Quick picks" style={[qp.box, { borderColor: c.line }]}>
        {picks.map((p, i) => {
          const on = p.page === chosen;
          return (
            <Press
              key={p.page}
              accessibilityRole="radio"
              accessibilityState={{ selected: on }}
              accessibilityLabel={`${p.text ? `${p.text}%` : `Page ${p.page}`}. ${p.label}`}
              onPress={() => {
                haptic.select();
                onPick(p.page, p.text);
              }}
              scale={0.99}
              style={[qp.row, i > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderColor: c.line }, on && { backgroundColor: c.raised }]}
            >
              <View style={[qp.page, !!p.text && { width: 80 }]}>
                <Text variant="caption" color={on ? 'accent' : 'dim'}>
                  {p.text ? 'At' : 'Page'}
                </Text>
                <Text variant="title" color={on ? 'accent' : 'ink'} style={{ fontVariant: ['tabular-nums'] }}>
                  {p.text ? `${p.text}%` : p.page}
                </Text>
              </View>
              <Text color={on ? 'ink' : 'dim'} style={{ flex: 1 }}>
                {p.label}
              </Text>
              <View style={[qp.mark, on ? { backgroundColor: c.accent, borderColor: c.accent } : { borderColor: c.dim }]}>{on ? <Icon name="check" size={13} color={c.onAccent} weight="bold" /> : null}</View>
            </Press>
          );
        })}
      </View>
    </View>
  );
}

const qp = StyleSheet.create({
  box: { borderWidth: 1, borderRadius: radius.panel, overflow: 'hidden' },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: 64, paddingHorizontal: space.lg, paddingVertical: space.sm },
  page: { width: 64 },
  mark: { width: 24, height: 24, borderRadius: 12, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
});
