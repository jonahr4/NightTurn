// Sync in the running app: at launch, shortly after each change, when the app comes back to
// the front, every minute while it is open, and once more on the way out.
import { AppState } from 'react-native';
import { database, refresh, useStore, whenWritten } from '../store';
import { getState } from './clock';
import { cloudTransport } from './native';
import { createSyncRunner } from './run';

const EVERY = 60_000;
let started = false;

/** Start syncing, where this build has iCloud. Safe to call more than once. */
export function startCloudSync() {
  if (started) return;
  const transport = cloudTransport();
  if (!transport) return;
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
