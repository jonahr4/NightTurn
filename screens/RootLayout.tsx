import { DarkTheme, DefaultTheme, Stack, ThemeProvider, useRouter, useSegments } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useRef } from 'react';
import { AppState, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { Button } from '../components/controls';
import { Empty } from '../components/layout';
import { dayOf } from '../lib/dates';
import { setSetting } from '../lib/db/write';
import { shouldAskGoal } from '../lib/goals';
import { enrich, warmShelves } from '../lib/library';
import { act, boot, setLive, useStore } from '../lib/store';
import { startCloudSync } from '../lib/sync/live';
import { shouldWelcome } from '../lib/welcome';
import { palettes, space, useColors, useFaces, useLight } from '../theme';
import { holdScheme, watchScheme } from '../theme/system';

SplashScreen.preventAutoHideAsync().catch(() => {});

export default function RootLayout() {
  const ready = useStore((s) => s.ready);
  const failed = useStore((s) => s.failed);
  const c = useColors();
  const { display } = useFaces();
  const paper = useLight();
  const theme = useStore((s) => s.lib.settings.theme);

  useEffect(() => {
    boot();
  }, []);

  useEffect(watchScheme, []);
  useEffect(() => {
    if (ready) holdScheme(theme, paper);
  }, [ready, theme, paper]);

  useEffect(() => {
    if (ready || failed) SplashScreen.hideAsync().catch(() => {});
    if (!ready) return;
    enrich().catch(() => {});
    warmShelves();
    startCloudSync();
  }, [ready, failed]);

  // The timer is saved on every change; save once more on the way out.
  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => {
      const live = useStore.getState().live;
      if (state === 'background' && live) setLive({ ...live, savedAt: Date.now() });
    });
    return () => sub.remove();
  }, []);

  if (failed) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', padding: space.side, backgroundColor: palettes.night.bg }}>
        <Empty title="Your library did not open" body={`Nothing has been deleted. ${failed}`}>
          <Button
            title="Try again"
            onPress={() => {
              useStore.setState({ failed: '' });
              boot();
            }}
          />
        </Empty>
      </View>
    );
  }
  if (!ready) return null;

  const base = paper ? DefaultTheme : DarkTheme;
  const sheet = { presentation: 'modal', headerShown: false, contentStyle: { backgroundColor: c.surface } } as const;

  return (
    <GestureHandlerRootView style={{ flex: 1, backgroundColor: c.bg }}>
      <ThemeProvider value={{ ...base, colors: { ...base.colors, primary: c.accent, background: c.bg, card: c.bg, text: c.ink, border: c.line, notification: c.accent } }}>
        <StatusBar style={paper ? 'dark' : 'light'} />
        <Stack
          screenOptions={{
            headerStyle: { backgroundColor: c.bg },
            headerTintColor: c.accent,
            headerTitleStyle: { fontFamily: display, color: c.ink },
            headerShadowVisible: false,
            headerBackButtonDisplayMode: 'minimal',
            contentStyle: { backgroundColor: c.bg },
          }}
        >
          <Stack.Screen name="(tabs)" options={{ headerShown: false, title: 'Back' }} />
          <Stack.Screen name="book/[id]" options={{ title: '' }} />
          <Stack.Screen name="series" options={{ title: '' }} />
          <Stack.Screen name="by" options={{ title: '' }} />
          <Stack.Screen name="settings" options={{ title: 'Settings' }} />
          <Stack.Screen name="settings-appearance" options={{ title: 'Appearance' }} />
          <Stack.Screen name="settings-reading" options={{ title: 'Reading' }} />
          <Stack.Screen name="settings-data" options={{ title: 'Your data' }} />
          <Stack.Screen name="badges" options={{ title: 'Badges' }} />
          <Stack.Screen name="year/[year]" options={{ title: 'Year in review' }} />
          <Stack.Screen name="privacy" options={{ title: 'Privacy policy' }} />
          <Stack.Screen name="support" options={{ title: 'Support' }} />
          <Stack.Screen name="settings-goals" options={{ title: 'Goals' }} />
          <Stack.Screen name="benchmark" options={{ title: 'Benchmark' }} />
          <Stack.Screen name="timer" options={{ presentation: 'fullScreenModal', headerShown: false, animation: 'slide_from_bottom' }} />
          {['start', 'stop', 'recap/[id]', 'finished/[id]', 'recover', 'add', 'scan', 'found', 'session/[id]', 'log', 'note', 'goals', 'audit', 'edit-book/[id]', 'edition/[id]', 'covers/[id]', 'badge/[id]'].map((name) => (
            <Stack.Screen key={name} name={name} options={sheet} />
          ))}
          <Stack.Screen name="pages/[id]" options={sheet} />
          {/* A picker over the Start form: part of the screen, so the form shows, dimmed and still, above it. */}
          <Stack.Screen name="start-book" options={{ ...sheet, presentation: 'formSheet', sheetAllowedDetents: [0.6, 1], sheetGrabberVisible: true }} />
          <Stack.Screen name="welcome" options={{ presentation: 'fullScreenModal', headerShown: false, animation: 'fade', gestureEnabled: false }} />
        </Stack>
        <Recovery />
        <FirstRun />
        <NewYear />
      </ThemeProvider>
    </GestureHandlerRootView>
  );
}

/** A timer found on disk at launch is offered back once the navigator is up. */
function Recovery() {
  const recovered = useStore((s) => s.recovered);
  const router = useRouter();
  useEffect(() => {
    if (!recovered) return;
    const t = setTimeout(() => {
      useStore.setState({ recovered: false });
      router.push('/recover');
    }, 50);
    return () => clearTimeout(t);
  }, [recovered, router]);
  return null;
}

/** A new reader with an empty library meets the welcome once, over the app it leads into. */
function FirstRun() {
  const router = useRouter();
  const welcome = useStore((s) => shouldWelcome(s.lib));
  const recovered = useStore((s) => s.recovered);
  useEffect(() => {
    if (!welcome || recovered) return;
    const t = setTimeout(() => router.push('/welcome'), 50);
    return () => clearTimeout(t);
    // Only the first answer matters: once shown it marks itself done.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return null;
}

/**
 * The first time the app is opened in a new year with last year's goal still standing, Goals opens to ask
 * for this year's. Once a year: after that the question waits in Goals. Only over a tab, never over
 * a timer or something half done, and only on opening, so midnight does not interrupt anyone.
 */
function NewYear() {
  const router = useRouter();
  const onTab = useRef(false);
  onTab.current = (useSegments() as string[])[0] === '(tabs)';
  useEffect(() => {
    let t: ReturnType<typeof setTimeout> | undefined;
    const ask = () => {
      clearTimeout(t);
      t = setTimeout(() => {
        const { lib, live } = useStore.getState();
        const today = dayOf();
        if (!onTab.current || !shouldAskGoal(lib, today, !!live)) return;
        act((db) => setSetting(db, 'goal_asked', Number(today.slice(0, 4))));
        router.push('/goals');
      }, 50);
    };
    ask();
    const sub = AppState.addEventListener('change', (state) => state === 'active' && ask());
    return () => {
      clearTimeout(t);
      sub.remove();
    };
  }, [router]);
  return null;
}
