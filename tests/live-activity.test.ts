// The Live Activity: what it shows for a live session, when iOS is told about it, what its
// buttons do, and that the layout can run where iOS runs it. How it looks and feels on a phone
// is not something Jest can say.
import { afterEach, beforeEach, describe, expect, jest, test } from '@jest/globals';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import app from '../app.json';
import pkg from '../package.json';
import { createController, type Shown } from '../lib/activity/controller';
import { layout } from '../lib/activity/layout';
import { activityView, type ActivityProps } from '../lib/activity/state';
import * as T from '../lib/timer';
import { palettes } from '../theme/tokens';

jest.mock('../lib/haptics', () => ({ haptic: { lap: () => {}, record: () => {}, tap: () => {}, select: () => {}, warn: () => {} } }));
jest.mock('../lib/db/open', () => ({
  openLibraryDb: async () => {
    const { memoryDb, seed } = require('./sqlite');
    const db = memoryDb();
    require('../lib/db/import').importLibrary(db, seed());
    return db;
  },
}));

// The layout only names these; it is run below with stand-ins.
jest.mock('@expo/ui/swift-ui', () => ({}));
jest.mock('@expo/ui/swift-ui/modifiers', () => ({}));

const T0 = 1_800_000_000_000;
const book = { title: 'Piranesi', total_pages: 245 };
const look = { buttons: true, colors: palettes.paper, island: palettes.night };
/** 10 page laps at 60 seconds a page: 10:00 to beat. */
const fresh = (over: Partial<T.Live> = {}) => ({ ...T.startLive({ sessionId: 's1', bookId: 'b1', startPage: 100, lapPages: 10, par: 60 }, T0), ...over });
const view = (l: T.Live, now: number) => activityView(l, book, look, now);

describe('what it shows', () => {
  test('a running lap: title, lap, pages, a clock iOS can count itself, and the time to beat', () => {
    const v = view(fresh(), T0 + 90_000);
    expect(v.props).toMatchObject({ title: 'Piranesi', lap: 'Lap 1', pages: 'pages 100 to 110', running: true, startedAt: T0, budget: 600, budgetText: '10:00', behind: false, lapAt: 'at page 110' });
    expect(v.behindAt).toBe(T0 + 600_000);
  });

  test('time passing changes nothing, so it never causes an update', () => {
    expect(view(fresh(), T0 + 200_000)).toEqual(view(fresh(), T0 + 1000));
  });

  test('past the usual pace it is behind, with no moment left to wait for', () => {
    const v = view(fresh(), T0 + 601_000);
    expect(v.props.behind).toBe(true);
    expect(v.behindAt).toBeNull();
  });

  test('paused: the clock is held as text, and says how far ahead or behind', () => {
    const ahead = view(T.pause(fresh(), T0 + 150_000), T0 + 999_000);
    expect(ahead.props).toMatchObject({ running: false, held: '2:30', behind: false, gap: '7:30', done: 0.25, lapAt: '' });
    expect(ahead.behindAt).toBeNull();
    const late = view(T.pause(fresh(), T0 + 645_000), T0 + 999_000);
    expect(late.props).toMatchObject({ held: '10:45', behind: true, gap: '0:45', done: 1 });
  });

  test('resumed: the clock counts from where the lap would have begun without the pause', () => {
    const l = T.resume(T.pause(fresh(), T0 + 150_000), T0 + 500_000);
    const v = view(l, T0 + 510_000);
    expect(v.props.startedAt).toBe(T0 + 350_000);
    expect(T.lapMs(l, T0 + 510_000)).toBe(T0 + 510_000 - v.props.startedAt);
    expect(v.behindAt).toBe(T0 + 950_000);
  });

  test('no pace on record: no budget and nothing to be behind', () => {
    const v = view(fresh({ par: null }), T0 + 9_999_000);
    expect(v.props).toMatchObject({ budget: null, behind: false, note: 'No pace on record yet. This lap sets it.' });
    expect(v.behindAt).toBeNull();
  });

  test('at the last page there is no lap to record', () => {
    const v = view(fresh({ startPage: 245 }), T0 + 5000);
    expect(v.props).toMatchObject({ lap: 'End of book', pages: '', lapAt: '', budget: null });
  });

  test('laps by percent are said in percent, as on the Timer', () => {
    const v = view(fresh({ lapPercent: 3 }), T0);
    expect(v.props).toMatchObject({ pages: '41% to 44%', lapAt: 'at 44%', budget: 420 });
  });

  test('a short last lap is measured against its own pages', () => {
    expect(view(fresh({ startPage: 241 }), T0).props).toMatchObject({ pages: 'pages 241 to 245', budget: 240 });
  });
});

describe('when iOS is told', () => {
  const calls: string[] = [];
  const shown = (name: string): Shown => ({
    update: async (p) => void calls.push(`${name} update ${p.lap} ${p.running ? 'running' : 'paused'}`),
    end: async () => void calls.push(`${name} end`),
  });
  let kept: Shown[] = [];
  let refuse = false;
  const make = () =>
    createController({
      existing: () => kept,
      start: (p) => {
        if (refuse) throw new Error('off');
        calls.push(`start ${p.lap}`);
        return shown('new');
      },
    });
  beforeEach(() => {
    calls.length = 0;
    kept = [];
    refuse = false;
  });

  test('starts once, updates on pause, resume and lap, ends with the session', async () => {
    const c = make();
    let l = fresh();
    c.show(view(l, T0));
    c.show(view({ ...l, savedAt: T0 + 5000 }, T0 + 5000)); // the save on the way to the background
    c.show(view((l = T.pause(l, T0 + 60_000)), T0 + 60_000));
    c.show(view((l = T.resume(l, T0 + 70_000)), T0 + 70_000));
    c.show(view((l = T.lap(l, 245, [], T0 + 400_000)!.live), T0 + 400_000));
    c.show(null);
    await c.settled();
    expect(calls).toEqual(['start Lap 1', 'new update Lap 1 paused', 'new update Lap 1 running', 'new update Lap 2 running', 'new end']);
  });

  test('after a relaunch it takes over the one iOS kept, and ends any extra', async () => {
    kept = [shown('kept'), shown('extra')];
    const c = make();
    c.show(view(fresh(), T0));
    await c.settled();
    expect(calls.sort()).toEqual(['extra end', 'kept update Lap 1 running']);
  });

  test('one swiped away is not put back during the same session', async () => {
    const c = make();
    c.show(view(fresh(), T0));
    kept = [];
    c.show(view(T.pause(fresh(), T0 + 9000), T0 + 9000));
    await c.settled();
    expect(calls.filter((x) => x.startsWith('start'))).toHaveLength(1);
  });

  test('an update iOS rejects does not stop the ones after it', async () => {
    let first = true;
    const c = createController({
      existing: () => [],
      start: () => ({
        update: async (p) => {
          if (first) {
            first = false;
            throw new Error('gone');
          }
          calls.push(p.lap);
        },
        end: async () => void calls.push('end'),
      }),
    });
    c.show(view(fresh(), T0));
    c.show(view(T.pause(fresh(), T0 + 9000), T0 + 9000));
    c.show(view(fresh({ startPage: 245 }), T0 + 10_000));
    c.show(null);
    await c.settled();
    expect(calls).toEqual(['End of book', 'end']);
  });

  test('an update iOS never answers does not hold back the next', async () => {
    let first = true;
    const c = createController({
      existing: () => [],
      start: () => ({
        update: (p) => {
          calls.push(p.lap);
          if (!first) return Promise.resolve();
          first = false;
          return new Promise(() => {});
        },
        end: async () => {},
      }),
    });
    c.show(view(fresh(), T0));
    c.show(view(T.pause(fresh(), T0 + 9000), T0 + 9000));
    c.show(view(fresh({ startPage: 245 }), T0 + 10_000));
    await c.settled();
    expect(calls).toEqual(['Lap 1', 'End of book']);
  });

  test('refused by iOS: no error, and it tries again at the next change', () => {
    const c = make();
    refuse = true;
    expect(() => c.show(view(fresh(), T0))).not.toThrow();
    refuse = false;
    c.show(view(fresh(), T0));
    expect(calls).toEqual(['start Lap 1']);
  });

  test('nothing running at launch: one left behind by a lost session is cleared', async () => {
    kept = [shown('orphan')];
    const c = make();
    c.show(null);
    await c.settled();
    expect(calls).toEqual(['orphan end']);
  });
});

describe('the buttons', () => {
  let store: typeof import('../lib/store');
  let A: typeof import('../lib/actions');
  let taps: typeof import('../lib/activity/taps');
  const live = () => store.useStore.getState().live!;

  beforeEach(async () => {
    jest.useFakeTimers({ doNotFake: ['nextTick', 'setImmediate'] });
    jest.setSystemTime(T0);
    jest.isolateModules(() => {
      store = require('../lib/store');
      A = require('../lib/actions');
      taps = require('../lib/activity/taps');
    });
    await store.boot();
    A.startTimer('b1', 286, 10, 380);
  });
  afterEach(() => void jest.useRealTimers());

  test('Pause, Resume and Lap do what the Timer’s buttons do', () => {
    jest.setSystemTime(T0 + 60_000);
    taps.applyTaps([{ target: 'pause', timestamp: T0 + 60_000 }]);
    expect(live()).toMatchObject({ runningSince: null, accumMs: 60_000 });
    jest.setSystemTime(T0 + 90_000);
    taps.applyTaps([{ target: 'resume', timestamp: T0 + 90_000 }]);
    expect(live().runningSince).toBe(T0 + 90_000);
    jest.setSystemTime(T0 + 390_000);
    taps.applyTaps([{ target: 'lap', timestamp: T0 + 390_000 }]);
    expect(live().splits).toEqual([{ pages: 10, ms: 360_000 }]);
    // Saved, not only on screen: this is what survives the app being closed again.
    expect(require('../lib/db/live').readLive(store.database())).toMatchObject({ splits: [{ pages: 10, ms: 360_000 }] });
  });

  test('taps heard late count from when they were made, in order', () => {
    jest.setSystemTime(T0 + 3_600_000);
    taps.applyTaps([
      { target: 'pause', timestamp: T0 + 500_000 },
      { target: 'lap', timestamp: T0 + 300_000 },
    ]);
    expect(live()).toMatchObject({ splits: [{ pages: 10, ms: 300_000 }], accumMs: 200_000, runningSince: null });
  });

  test('a double tap on Lap records one lap', () => {
    jest.setSystemTime(T0 + 301_000);
    taps.applyTaps([
      { target: 'lap', timestamp: T0 + 300_000 },
      { target: 'lap', timestamp: T0 + 300_900 },
    ]);
    expect(live().splits).toHaveLength(1);
  });

  test('a tap from before this session, an unknown one, or one with no session does nothing', () => {
    const before = live();
    taps.applyTaps([{ target: 'lap', timestamp: T0 - 1 }, { target: 'stop', timestamp: T0 + 1 }]);
    expect(live()).toBe(before);
    A.discardTimer();
    expect(() => taps.applyTaps([{ target: 'lap', timestamp: T0 + 9000 }])).not.toThrow();
    expect(store.useStore.getState().live).toBeNull();
  });
});

describe('the layout, run as iOS runs it', () => {
  type Node = { type: string; props: Record<string, any> };
  // Only what expo-widgets puts in the widget process: the SwiftUI components, their modifiers
  // and the JSX runtime. Anything else the layout reaches for is a ReferenceError here too.
  const names = (file: string) => [...fs.readFileSync(path.join(__dirname, '..', 'node_modules/@expo/ui/src/swift-ui', file), 'utf8').matchAll(/export (?:const|function) (\w+)/g)].map((m) => m[1]);
  const jsx = (type: unknown, { ...props }: object) => ({ type, props });
  const globals: Record<string, unknown> = { _jsx: jsx, _jsxs: jsx, _Fragment: 'Fragment', shapes: { capsule: () => 'capsule' } };
  for (const c of ['Button', 'HStack', 'VStack', 'Image', 'ProgressView', 'Spacer', 'Text']) globals[c] = c;
  for (const m of [...names('modifiers/index.ts'), ...names('modifiers/widgets.ts'), ...names('modifiers/background.ts')]) globals[m] ??= (...args: unknown[]) => ({ m, args });
  const run = vm.runInContext(`(${layout as unknown as string})`, vm.createContext(globals)) as (p: ActivityProps, env: object) => Record<string, Node>;
  const draw = (l: T.Live, now: number, env: object = {}, over: Partial<ActivityProps> = {}) => run(JSON.parse(JSON.stringify({ ...view(l, now).props, ...over })), env);
  const all = (n: unknown): Node[] => (Array.isArray(n) ? n.flatMap(all) : n && typeof n === 'object' && 'type' in n ? [n as Node, ...all((n as Node).props.children)] : []);
  const words = (n: unknown): string => (typeof n === 'string' ? n : Array.isArray(n) ? n.map(words).join('') : n && typeof n === 'object' && 'type' in n ? words((n as Node).props.children) : '');
  const targets = (n: Node) => all(n).filter((x) => x.type === 'Button').map((x) => x.props.target);

  test('it is source text by the time the app sends it', () => {
    expect(typeof layout).toBe('string');
  });

  test('running: every place has a clock, and both big ones have Pause and Lap', () => {
    const v = draw(fresh(), T0 + 5000);
    expect(Object.keys(v).sort()).toEqual(['banner', 'bannerSmall', 'compactLeading', 'compactTrailing', 'expandedBottom', 'expandedLeading', 'expandedTrailing', 'minimal']);
    for (const place of ['banner', 'bannerSmall', 'compactTrailing', 'minimal', 'expandedTrailing']) {
      const ticking = all(v[place]).find((n) => n.props.timerInterval && n.props.countsDown === false);
      expect(ticking!.props.timerInterval.lower.getTime()).toBe(T0);
    }
    expect(targets(v.banner)).toEqual(['pause', 'lap']);
    expect(targets(v.expandedBottom)).toEqual(['pause', 'lap']);
    for (const text of ['Piranesi', 'Lap 1, pages 100 to 110', ' left to beat 10:00', 'Lap at page 110']) expect(words(v.banner)).toContain(text);
    expect(words(v.expandedLeading) + words(v.expandedBottom)).toMatch(/Lap 1.*Piranesi.*left to beat/);
    // iOS may redraw late, so a running lap never says Ahead when it might not be.
    expect(words(v.banner)).not.toContain('Ahead');
  });

  test('when iOS marks it stale the lap has passed its time: it says behind, with the app asleep', () => {
    const v = draw(fresh(), T0 + 5000, { isStale: true });
    expect(words(v.banner)).toContain('Behind,  over your usual 10:00');
    expect(words(v.expandedBottom)).toContain('Behind');
  });

  test('stale means nothing while paused or without a pace', () => {
    expect(words(draw(T.pause(fresh(), T0 + 9000), T0 + 9000, { isStale: true }).banner)).toContain('Paused. Ahead, 9:51 left to beat 10:00');
    expect(words(draw(fresh({ par: null }), T0, { isStale: true }).banner)).toContain('No pace on record yet');
  });

  test('paused: the clock is still, and the only button is Resume', () => {
    const v = draw(T.pause(fresh(), T0 + 150_000), T0 + 150_000);
    expect(all(v.banner).some((n) => n.props.timerInterval)).toBe(false);
    expect(words(v.compactTrailing)).toBe('2:30');
    expect(targets(v.banner)).toEqual(['resume']);
  });

  test('end of book: no Lap button. iOS 16: no buttons at all, since they would do nothing', () => {
    expect(targets(draw(fresh({ startPage: 245 }), T0).banner)).toEqual(['pause']);
    expect(targets(draw(fresh(), T0, {}, { buttons: false }).banner)).toEqual([]);
  });
});

describe('the build', () => {
  const root = path.join(__dirname, '..');
  const read = (f: string) => fs.readFileSync(path.join(root, f), 'utf8');

  test('the widget extension and its app group are named after the app', () => {
    const plugin = app.expo.plugins.find((p) => Array.isArray(p) && p[0] === 'expo-widgets') as [string, Record<string, string>];
    expect(plugin[1]).toEqual({ bundleIdentifier: `${app.expo.ios.bundleIdentifier}.ExpoWidgetsTarget`, groupIdentifier: `group.${app.expo.ios.bundleIdentifier}` });
  });

  test('the entry sets it up before Expo Router, and Android leaves the widgets module out', () => {
    expect(pkg.main).toBe('index.ts');
    expect(read('index.ts')).toMatch(/import '\.\/lib\/activity\/start';\nimport 'expo-router\/entry';/);
    expect(pkg.expo.autolinking.android.exclude).toContain('expo-widgets');
    expect(read('lib/activity/start.ts')).not.toMatch(/import/);
  });

  // LiveTaps listens for a notification expo-widgets does not document. If an update renames it,
  // or its fields, this fails before a build does nothing on a phone.
  test('expo-widgets still posts the notification the native tap queue listens for', () => {
    const ours = read('modules/live-taps/ios/LiveTapsModule.swift');
    const name = ours.match(/posted = Notification\.Name\("(\w+)"\)/)![1];
    expect(read('node_modules/expo-widgets/ios/WidgetsModule.swift')).toContain(`let onUserInteraction = "${name}"`);
    expect(read('node_modules/expo-widgets/ios/WidgetsEvents.swift')).toContain('["eventData": eventData]');
    const intent = read('node_modules/expo-widgets/ios/Widgets/AppIntent.swift').split('struct LiveActivityUserInteraction: LiveActivityIntent')[1];
    expect(intent).toMatch(/"target": target as Any,\s+"timestamp": Int\(/);
  });
});
