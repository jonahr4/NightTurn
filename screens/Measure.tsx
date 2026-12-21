// Measure a book: photograph three sample pages, count their words on the phone, keep the
// median as its words a page. Photos are deleted as soon as they are read.
import { Image } from 'expo-image';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useMemo, useRef, useState } from 'react';
import { Linking, View } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';
import { Button } from '../components/controls';
import { Icon } from '../components/Icon';
import { Sheet } from '../components/layout';
import { PageCamera, useCameraAccess, type PageCameraHandle } from '../components/PageCamera';
import { ScanBar } from '../components/ScanBar';
import { Text } from '../components/Text';
import { useToday } from '../hooks';
import { longDate } from '../lib/dates';
import { setWords } from '../lib/db/write';
import { count, plural } from '../lib/format';
import { haptic } from '../lib/haptics';
import { measurePage, samplePages } from '../lib/ocr';
import { pageReader, removePhoto } from '../lib/reader';
import { act, useLib } from '../lib/store';
import { estimate, scanText, type Verdict } from '../lib/words';
import { radius, space, useColors } from '../theme';

const SAMPLES = 3;
const WHERE = ['early in the book', 'from the middle', 'late in the book'];

type Phase = { kind: 'aim' } | { kind: 'reading'; uri: string } | { kind: 'refused'; verdict: Extract<Verdict, { ok: false }>; words: number } | { kind: 'failed'; message: string };

export default function Measure() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const lib = useLib();
  const book = lib.books.find((b) => b.id === id);
  const router = useRouter();
  const today = useToday();
  const c = useColors();
  const still = useReducedMotion();
  const [permission, ask] = useCameraAccess();
  const reader = useMemo(() => pageReader(), []);
  const camera = useRef<PageCameraHandle>(null);
  const [samples, setSamples] = useState<number[]>([]);
  const [phase, setPhase] = useState<Phase>({ kind: 'aim' });

  if (!book) return <Sheet title="Measure this book"><Text>That book is gone.</Text></Sheet>;
  if (!reader) {
    return (
      <Sheet title="Measure this book" subtitle={book.title}>
        <Text>Counting words from photos needs the iPhone app. Nothing has changed.</Text>
      </Sheet>
    );
  }

  const suggest = samplePages(book.total_pages);
  const step = samples.length;
  const done = step >= SAMPLES;
  const result = estimate(samples, today);
  const prior = book.meta?.words;

  const accept = (words: number) => {
    haptic.tap();
    setSamples((s) => [...s, words]);
    setPhase({ kind: 'aim' });
  };

  const shoot = async () => {
    let uri: string;
    try {
      uri = await camera.current!.capture();
    } catch (e) {
      setPhase({ kind: 'failed', message: (e as Error).message });
      return;
    }
    setPhase({ kind: 'reading', uri });
    try {
      // Long enough to see the sweep; skipped when motion is reduced.
      const [r] = await Promise.all([measurePage(reader, uri, book, samples, removePhoto), new Promise((ok) => setTimeout(ok, still ? 0 : 1300))]);
      if (r.verdict.ok) accept(r.count.words);
      else {
        haptic.warn();
        setPhase({ kind: 'refused', verdict: r.verdict, words: r.count.words });
      }
    } catch {
      setPhase({ kind: 'failed', message: 'That photo could not be read. Try again.' });
    }
  };

  const save = (list = samples) => {
    const scan = estimate(list, today);
    if (!scan) return;
    act((db) => setWords(db, book.id, scan));
    haptic.tap();
    router.back();
  };

  if (!permission) return <Sheet title="Measure this book" subtitle={book.title} />;
  if (!permission.granted) {
    return (
      <Sheet title="Measure this book" subtitle={book.title}>
        <Text>The camera photographs a few pages so their words can be counted. The counting happens on this phone, and each photo is deleted as soon as it is read. Only the counts are kept.</Text>
        {permission.canAskAgain ? <Button kind="primary" title="Allow the camera" onPress={ask} /> : <Button title="Open Settings to allow the camera" onPress={() => Linking.openSettings()} />}
      </Sheet>
    );
  }

  const status =
    phase.kind === 'reading'
      ? 'Counting the words'
      : phase.kind === 'refused'
        ? phase.verdict.message
        : phase.kind === 'failed'
          ? phase.message
          : done
            ? 'Three pages counted.'
            : `Page ${step + 1} of ${SAMPLES}: one ${WHERE[step]}${suggest ? `, around page ${suggest[step]}` : ''}. Hold the phone over a single page of text, flat and well lit.`;

  return (
    <Sheet
      title="Measure this book"
      subtitle={book.title}
      footer={
        done ? (
          <Button kind="primary" title="Save" detail={result ? scanText(result) : undefined} onPress={() => save()} />
        ) : phase.kind === 'refused' ? (
          <>
            <Button kind="primary" title="Try another page" onPress={() => setPhase({ kind: 'aim' })} />
            {phase.verdict.override ? <Button kind="text" title={`Count it anyway (${plural(phase.words, 'word')})`} onPress={() => accept(phase.words)} /> : null}
          </>
        ) : (
          <>
            <Button kind="primary" icon="camera" title={`Photograph page ${step + 1}`} disabled={phase.kind === 'reading'} onPress={shoot} />
            {step === SAMPLES - 1 && phase.kind !== 'reading' ? <Button kind="text" title={`Save with 2 pages${result ? ` (~${count(result.per_page)} a page)` : ''}`} onPress={() => save()} /> : null}
          </>
        )
      }
    >
      {step === 0 && phase.kind === 'aim' ? (
        <Text color="dim">
          Three pages, one early, one in the middle and one late, give this book's words a page. Then your speed can be shown in words a minute, which compares fairly across books. Photos are read on this phone and
          deleted straight away.
        </Text>
      ) : null}
      {prior ? <Text variant="caption">Saving replaces the current {scanText(prior)}, measured {longDate(prior.at)}.</Text> : null}

      <View style={{ flexDirection: 'row', gap: space.sm }} accessible accessibilityLabel={`${step} of ${SAMPLES} pages counted${samples.length ? `: ${samples.join(', ')} words` : ''}`}>
        {Array.from({ length: SAMPLES }, (_, i) => (
          <View key={i} style={{ flex: 1, alignItems: 'center', gap: 2, paddingVertical: space.sm, borderRadius: radius.control, backgroundColor: samples[i] ? c.raised : 'transparent', borderWidth: 1, borderColor: i === step && !done ? c.accent : c.line }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
              {samples[i] ? <Icon name="check" size={13} color={c.good} weight="bold" /> : null}
              <Text variant="label" color={samples[i] ? 'ink' : 'dim'}>
                {samples[i] ? count(samples[i]) : `Page ${i + 1}`}
              </Text>
            </View>
            <Text variant="caption">{samples[i] ? 'words' : WHERE[i].replace(' in the book', '').replace('from the ', '')}</Text>
          </View>
        ))}
      </View>

      <Text color={phase.kind === 'refused' || phase.kind === 'failed' ? 'bad' : 'dim'} accessibilityLiveRegion="polite">
        {status}
      </Text>

      {done && result ? (
        <View style={{ gap: space.xs, paddingVertical: space.lg, alignItems: 'center' }}>
          <Text variant="display" color="accent">
            ~{count(result.per_page)}
          </Text>
          <Text variant="label" color="ink">
            words a page
          </Text>
          <Text variant="caption" center>
            The middle of your three counts, so one odd page can't skew it.
          </Text>
        </View>
      ) : (
        <View style={{ aspectRatio: 3 / 4, borderRadius: radius.panel, overflow: 'hidden', backgroundColor: '#000' }}>
          {phase.kind === 'reading' ? (
            <>
              <Image source={{ uri: phase.uri }} style={{ flex: 1 }} contentFit="cover" />
              <ScanBar />
            </>
          ) : (
            <>
              <PageCamera ref={camera} />
              <View pointerEvents="none" style={{ position: 'absolute', left: '8%', right: '8%', top: '6%', bottom: '6%', borderWidth: 2, borderColor: c.accent, borderRadius: radius.control, opacity: 0.8 }} />
            </>
          )}
        </View>
      )}

    </Sheet>
  );
}
