// Sync in the running app: at launch, shortly after each change, when the app comes back to
// the front, every minute while it is open, and once more on the way out.
import { AppState } from 'react-native';
import { database, refresh, useStore, whenWritten } from '../store';
import { getState } from './clock';
import { cloudBuild, cloudTransport } from './native';
import { createSyncRunner } from './run';

const EVERY = 60_000;
let started = false;

/** Start syncing, where this build has iCloud. Safe to call more than once. */
export function startCloudSync() {
  if (started) return;
  const build = cloudBuild();
  useStore.setState({ build });
  const transport = build === 'ready' ? cloudTransport() : null;
  if (!transport) {
    // A build that should have iCloud but doesn't says so in the Metro log too. Expo Go is
    // expected to lack it, so it gets no warning toast on every launch.
    if (__DEV__ && (build === 'noModule' || build === 'noContainer')) console.warn(`iCloud sync is off in this build (${build}). See docs/sync.md, "Check it on the phone".`);
    return;
  }
  started = true;
  const syncedAt = () => Number(getState(database(), 'synced_at')) || null;
  useStore.setState({ cloud: true, syncedAt: syncedAt() });

  const runner = createSyncRunner({ db: database, transport, onPulled: refresh, onReport: (sync) => useStore.setState({ sync, syncedAt: syncedAt() }) });
  const now = () => void runner.request().catch(() => {});
  whenWritten(runner.soon);

  let poll: ReturnType<typeof setInterval> | null = null;
  const front = () => {
    now();
    poll ??= setInterval(now, EVERY);
  };
  front();
  AppState.addEventListener('change', (state) => {
    if (state === 'active') return front();
    if (state !== 'background') return;
    if (poll) clearInterval(poll);
    poll = null;
    // Send the session just logged before iOS suspends the app.
    now();
  });
}
