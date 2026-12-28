// The Live Activity in the running app. Imported by index.ts rather than a screen, because a
// button tapped on the Lock Screen can start the app in the background, where no screen is drawn.
import { requireOptionalNativeModule } from 'expo';
import { AppState, Platform } from 'react-native';
import { colorsFor, palettes } from '../../theme';
import { boot, useStore } from '../store';
import { createController, type Shown } from './controller';
import { layout } from './layout';
import { activityView, type ActivityProps } from './state';
import { applyTaps, type Tap } from './taps';

/** modules/live-taps: keeps taps until JavaScript is up to take them. */
type LiveTaps = { waiting(): boolean; take(): Tap[]; done(): void };

// Expo Go, and builds made before this feature, have no widgets module to load.
if (requireOptionalNativeModule('ExpoWidgets')) begin();

function begin() {
  const { addUserInteractionListener, createLiveActivity } = require('expo-widgets') as typeof import('expo-widgets');
  const taps = requireOptionalNativeModule<LiveTaps>('NightTurnLiveTaps');
  const factory = createLiveActivity<ActivityProps>('ReadingTimer', layout);
  const date = (ms: number | null) => (ms == null ? undefined : new Date(ms));
  const wrap = (a: ReturnType<typeof factory.start>): Shown => ({
    update: (props, behindAt) => a.update(props, date(behindAt)),
    end: () => a.end('immediate'),
  });
  const controller = createController({
    existing: () => factory.getInstances().map(wrap),
    start: (props, behindAt) => wrap(factory.start(props, 'nightturn:///timer', date(behindAt))),
  });
  const buttons = Number.parseInt(String(Platform.Version), 10) >= 17;

  const sync = () => {
    const { ready, live, lib } = useStore.getState();
    // With taps waiting this session is out of date. `drain` applies them and draws once.
    if (!ready || taps?.waiting()) return;
    const { settings } = lib;
    if (!live || settings.live_activity === false) return controller.show(null);
    const colors = colorsFor(settings);
    const paper = settings.theme === 'paper' || (settings.theme === 'custom' && settings.custom?.base === 'paper');
    const pick = ({ bg, raised, ink, dim, accent, onAccent, good, bad }: typeof colors) => ({ bg, raised, ink, dim, accent, onAccent, good, bad });
    controller.show(
      activityView(live, lib.books.find((b) => b.id === live.bookId), { buttons, colors: pick(colors), island: pick(paper ? palettes.night : colors) }, Date.now()),
    );
  };

  const drain = async (heard?: Tap) => {
    await boot();
    // The library did not open: leave the taps where they are for the next try.
    if (!useStore.getState().ready) return taps?.done();
    const kept = taps?.take() ?? [];
    // The event itself is the fallback for a build whose native queue did not catch it.
    applyTaps(kept.length || !heard ? kept : [heard]);
    sync();
    await controller.settled();
    // The tap is on the Lock Screen now, so iOS may suspend the app again.
    taps?.done();
  };

  useStore.subscribe((s, was) => {
    if (s.ready !== was.ready || s.live !== was.live || s.lib !== was.lib) sync();
  });
  AppState.addEventListener('change', (state) => {
    if (state !== 'active') return;
    if (taps?.waiting()) void drain();
    else sync();
  });
  addUserInteractionListener((e) => void drain({ target: e.target, timestamp: e.timestamp }));
  // Taps from before JavaScript was running, which may be what started it.
  if (taps?.waiting()) void drain();
}
