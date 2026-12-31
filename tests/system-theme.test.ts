// Settings, Appearance: System follows the device's Light or Dark Mode, live. Everything else stays
// as picked whatever the device does, and an app with nothing stored is Night, as it always was.
import { beforeEach, describe, expect, jest, test } from '@jest/globals';
import type { ReactElement, ReactNode } from 'react';
import { exportLibrary, importLibrary } from '../lib/db/import';
import { readLibrary, readSettings } from '../lib/db/read';
import { setSetting } from '../lib/db/write';
import type { Scheme, ThemeName } from '../lib/types';
import { contrast } from '../theme/custom';
import { memoryDb } from './sqlite';

type El = ReactElement<Record<string, any>>;

let mockDb: ReturnType<typeof memoryDb>;
let mockScheme: Scheme = 'dark';

/** A phone as React Native sees it: while the app holds a scheme, the phone's own is not reported. */
const mockPhone = {
  own: 'light' as Scheme,
  held: null as Scheme | null,
  tell: [] as ((e: { colorScheme: Scheme }) => void)[],
  seen: () => mockPhone.held ?? mockPhone.own,
  change(make: () => void) {
    const before = mockPhone.seen();
    make();
    if (mockPhone.seen() !== before) mockPhone.tell.forEach((f) => f({ colorScheme: mockPhone.seen() }));
  },
};
jest.mock('react-native-web/dist/exports/Appearance', () => ({
  __esModule: true,
  default: {
    getColorScheme: () => mockPhone.seen(),
    setColorScheme: (s: string) => mockPhone.change(() => (mockPhone.held = s === 'auto' ? null : (s as Scheme))),
    addChangeListener: (f: () => void) => {
      mockPhone.tell.push(f);
      return { remove: () => (mockPhone.tell = mockPhone.tell.filter((x) => x !== f)) };
    },
  },
}));
jest.mock('react-native-web/dist/exports/AppState', () => ({ __esModule: true, default: { addEventListener: () => ({ remove: () => {} }) } }));
jest.mock('react-native-web/dist/exports/Platform', () => ({ __esModule: true, default: { OS: 'ios', select: (o: Record<string, unknown>) => o.ios ?? o.default } }));

// There is no renderer in this project: effects are kept here and run after each draw when their inputs change.
const mockEffects = { at: 0, last: [] as unknown[][], queue: [] as (() => unknown)[] };
jest.mock('react', () => ({
  ...(jest.requireActual('react') as object),
  useEffect: (run: () => unknown, deps: unknown[]) => {
    const i = mockEffects.at++;
    if (!mockEffects.last[i] || deps.some((d, k) => d !== mockEffects.last[i][k])) mockEffects.queue.push(run);
    mockEffects.last[i] = deps;
  },
}));
jest.mock('expo-router', () => ({
  DarkTheme: { dark: true }, DefaultTheme: { dark: false }, ThemeProvider: () => null,
  Stack: Object.assign(() => null, { Screen: () => null }),
  useRouter: () => ({}), useSegments: () => [],
}));
jest.mock('expo-splash-screen', () => ({ preventAutoHideAsync: async () => {}, hideAsync: async () => {} }));
jest.mock('expo-status-bar', () => ({ StatusBar: () => null }));
jest.mock('react-native-gesture-handler', () => ({ GestureHandlerRootView: () => null }));
jest.mock('../components/controls', () => ({ Button: () => null, Segments: () => null }));
jest.mock('../components/CustomLook', () => ({ CustomLook: () => null }));
jest.mock('../components/Icon', () => ({ Icon: () => null }));
jest.mock('../components/layout', () => ({ Empty: () => null, Panel: () => null, Screen: () => null, Section: () => null }));
jest.mock('../components/Press', () => ({ Press: () => null }));
jest.mock('../components/Text', () => ({ Text: () => null }));
jest.mock('../lib/library', () => ({ enrich: async () => {}, warmShelves: () => {} }));
jest.mock('../lib/sync/live', () => ({ startCloudSync: () => {} }));
jest.mock('../lib/store', () => {
  const settings = () => jest.requireActual<typeof import('../lib/db/read')>('../lib/db/read').readSettings(mockDb);
  const state = () => ({ ready: true, failed: '', live: null, lib: { settings: settings() }, scheme: mockScheme });
  return {
    act: (change: (db: typeof mockDb) => void) => change(mockDb),
    boot: () => {}, setLive: () => {},
    useLib: () => state().lib,
    useStore: Object.assign((pick: (s: object) => unknown) => pick(state()), { getState: state, setState: (s: { scheme: Scheme }) => (mockScheme = s.scheme) }),
  };
});
/* eslint-disable import/first */
import { StatusBar } from 'expo-status-bar';
import { ThemeProvider } from 'expo-router';
import { Segments } from '../components/controls';
import { Section } from '../components/layout';
import RootLayout from '../screens/RootLayout';
import SettingsAppearance, { appearanceLine } from '../screens/SettingsAppearance';
import { colorsFor, lightFor, palettes, themeFor, useColors, useLight } from '../theme';
/* eslint-enable import/first */

function elements(node: ReactNode): El[] {
  if (Array.isArray(node)) return node.flatMap(elements);
  if (!node || typeof node !== 'object' || !('props' in node)) return [];
  const el = node as El;
  return [el, ...elements(el.props.children)];
}

/** Draw the root of the app until it settles, as React would, and say what it looks like. */
function app() {
  let drawn: El[] = [];
  do {
    mockEffects.at = 0;
    mockEffects.queue = [];
    drawn = elements(RootLayout());
    mockEffects.queue.forEach((run) => run());
  } while (mockEffects.queue.length);
  const nav = drawn.find((e) => e.type === (ThemeProvider as unknown))!.props.value;
  return { bg: useColors().bg, light: useLight(), nav: nav.colors.background, navDark: nav.dark, bar: drawn.find((e) => e.type === (StatusBar as unknown))!.props.style, native: mockPhone.seen() };
}
const PAPER = { bg: palettes.paper.bg, light: true, nav: palettes.paper.bg, navDark: false, bar: 'dark', native: 'light' };
const NIGHT = { bg: palettes.night.bg, light: false, nav: palettes.night.bg, navDark: true, bar: 'light', native: 'dark' };

const theme = () => elements(SettingsAppearance()).find((e) => e.type === (Segments as unknown) && e.props.label === 'Appearance')!;
const note = () => elements(SettingsAppearance()).find((e) => e.type === (Section as unknown) && e.props.title === 'Theme')!.props.note;
const pick = (t: ThemeName) => theme().props.onChange(t);
const phone = (own: Scheme) => mockPhone.change(() => (mockPhone.own = own));

beforeEach(() => {
  mockDb = memoryDb();
  mockScheme = 'dark';
  Object.assign(mockPhone, { own: 'light', held: null, tell: [] });
  Object.assign(mockEffects, { at: 0, last: [], queue: [] });
});

describe('which theme is drawn', () => {
  test('System is Paper on a light device and Night on a dark one; the rest ignore the device', () => {
    expect(themeFor('system', 'light')).toBe('paper');
    expect(themeFor('system', 'dark')).toBe('night');
    for (const t of ['night', 'ember', 'paper', 'custom'] as const) for (const s of ['light', 'dark'] as const) expect(themeFor(t, s)).toBe(t);
    expect(colorsFor({ theme: 'system' }, 'light')).toBe(palettes.paper);
    expect(colorsFor({ theme: 'system' }, 'dark')).toBe(palettes.night);
    expect(lightFor({ theme: 'custom', custom: { base: 'paper', accent: 'blue', text: 'soft' } }, 'dark')).toBe(true);
  });

  test('a theme this version does not know is Night', () => {
    setSetting(mockDb, 'theme', 'sepia' as never);
    expect(app()).toEqual(NIGHT);
    expect(theme().props.value).toBe('night');
  });
});

describe('the app', () => {
  test('nothing stored is Night, even on a device in Light Mode', () => {
    expect(readSettings(mockDb).theme).toBe('night');
    expect(theme().props.value).toBe('night');
    expect(app()).toEqual(NIGHT);
    phone('dark');
    phone('light');
    expect(app()).toEqual(NIGHT);
  });

  test('picking System on a light device goes to Paper at once, then follows the device', () => {
    app();
    pick('system');
    expect(app()).toEqual(PAPER);
    phone('dark');
    expect(app()).toEqual(NIGHT);
    phone('light');
    expect(app()).toEqual(PAPER);
  });

  test('picked while the device matches the old theme, System still follows the next change', () => {
    mockPhone.own = 'dark';
    app();
    pick('system');
    expect(app()).toEqual(NIGHT);
    phone('light');
    expect(app()).toEqual(PAPER);
  });

  test('leaving System stops following', () => {
    pick('system');
    app();
    pick('night');
    expect(app()).toEqual(NIGHT);
    pick('paper');
    expect(app()).toEqual(PAPER);
    phone('dark');
    expect(app()).toEqual(PAPER);
  });

  test('a restart keeps System and opens in the device mode', () => {
    pick('system');
    app();
    Object.assign(mockPhone, { own: 'dark', held: null, tell: [] });
    Object.assign(mockEffects, { last: [] });
    expect(app()).toEqual(NIGHT);
    expect(theme().props.value).toBe('system');
  });
});

describe('Settings', () => {
  test('offers System with the four looks, and says what each one is', () => {
    expect(theme().props.options).toEqual([['system', 'System'], ['night', 'Night'], ['ember', 'Ember'], ['paper', 'Paper'], ['custom', 'Custom']]);
    const notes = new Set<string>();
    for (const [t] of theme().props.options as [ThemeName][]) {
      pick(t);
      expect(theme().props.value).toBe(t);
      notes.add(note());
    }
    expect(notes.size).toBe(5);
    expect(appearanceLine({ theme: 'system' })).toBe('System, Classic');
  });

  test('Custom picked from System starts from the look on screen', () => {
    pick('system');
    app();
    pick('custom');
    expect(readSettings(mockDb)).toMatchObject({ theme: 'custom', custom: { base: 'paper' } });
  });

  test('System travels with a backup and never replaces a choice made here', () => {
    pick('system');
    const file = JSON.parse(JSON.stringify(exportLibrary(readLibrary(mockDb), () => null)));
    const fresh = memoryDb();
    importLibrary(fresh, file);
    expect(readSettings(fresh).theme).toBe('system');
    const chosen = memoryDb();
    setSetting(chosen, 'theme', 'ember');
    importLibrary(chosen, file);
    expect(readSettings(chosen).theme).toBe('ember');
  });
});

test('chart columns stand off the page on Paper, and are what they were on Night and Ember', () => {
  expect(contrast(palettes.paper.bar, palettes.paper.bg)).toBeGreaterThanOrEqual(1.5);
  expect(contrast(palettes.paper.accent, palettes.paper.bar)).toBeGreaterThanOrEqual(3);
  for (const base of ['night', 'ember'] as const) expect(palettes[base].bar).toBe(palettes[base].raised);
});

test('words, figures and the faster and slower colours stay readable on every surface of Night and Paper', () => {
  for (const base of ['night', 'paper'] as const) {
    const c = palettes[base];
    for (const on of ['bg', 'surface', 'raised'] as const)
      for (const ink of ['ink', 'dim', 'accent', 'good', 'bad'] as const) expect([base, ink, on, contrast(c[ink], c[on]) >= 4.5]).toEqual([base, ink, on, true]);
  }
});
