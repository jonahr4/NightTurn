// What Settings can truthfully say about iCloud. It reports only what the sync layer
// knows: whether this build has iCloud, how the last round ended, and when a round last
// finished (the engine's own `synced_at`). It never invents a time.
import { dayOf } from './dates';
import { plural } from './format';
import type { CloudBuild } from './sync/build';
import type { SyncReport } from './sync/types';

export type SyncView = { title: string; detail: string; tone: 'good' | 'accent' | 'dim' | 'bad' };

const clockTime = (at: number) => new Date(at).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });

/** "just now", "12 minutes ago", "Today at 9:41 PM", "Yesterday at ...", or a date. */
export function agoLine(at: number, now = Date.now()): string {
  const mins = Math.floor((now - at) / 60_000);
  if (mins < 1) return 'just now';
  if (mins < 60) return `${plural(mins, 'minute')} ago`;
  const day = dayOf(new Date(at).toISOString());
  const today = dayOf(new Date(now).toISOString());
  if (day === today) return `today at ${clockTime(at)}`;
  const yesterday = dayOf(new Date(now - 86_400_000).toISOString());
  if (day === yesterday) return `yesterday at ${clockTime(at)}`;
  return `${new Date(at).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })} at ${clockTime(at)}`;
}

/**
 * Where the library is, as far as the sync layer knows.
 * - `device`: only here. This build has no iCloud, or iCloud is off and has never synced.
 * - `icloud`: the last round finished with nothing left waiting.
 * - `unsure`: anything between (offline, some changes refused, signed out after syncing, or
 *   no round finished yet), where neither claim is safe to make.
 */
export type LibraryPlace = 'device' | 'icloud' | 'unsure';

export function libraryPlace({ cloud, report, syncedAt }: { cloud: boolean; report: SyncReport | null; syncedAt: number | null }): LibraryPlace {
  if (!cloud) return 'device';
  switch (report?.state) {
    case 'synced':
      return 'icloud';
    case 'noAccount':
    case 'restricted':
    case 'unavailable':
    case 'notSetUp':
      return syncedAt ? 'unsure' : 'device';
    default:
      return 'unsure';
  }
}

const LOCAL_ONLY = 'Until then your library is stored on this device only, so keep a backup.';

/** Why a build without iCloud has none. Each case names a different fix. */
function noCloud(build: CloudBuild): SyncView {
  switch (build) {
    case 'expoGo':
      return { title: 'Not available in Expo Go', detail: `Expo Go can't load NightTurn's iCloud module. Install a NightTurn build from EAS to sync. ${LOCAL_ONLY}`, tone: 'dim' };
    case 'noModule':
      return { title: 'This build has no iCloud module', detail: `It was made without NightTurn's iCloud module, so it can't sync. Install a fresh build. ${LOCAL_ONLY}`, tone: 'bad' };
    case 'noContainer':
      return { title: 'This build has no iCloud container', detail: `It was made without the iCloud capability, so it can't sync. Install a fresh build. ${LOCAL_ONLY}`, tone: 'bad' };
    default:
      return { title: 'Not available in this build', detail: 'This build has no iCloud. Your library is stored on this device only, so keep a backup.', tone: 'dim' };
  }
}

const said = (error: string | undefined) => (error ? `iCloud said: "${error}". ` : '');

export function syncView({
  cloud,
  build = 'otherPlatform',
  report,
  syncedAt,
  now = Date.now(),
}: {
  cloud: boolean;
  build?: CloudBuild;
  report: SyncReport | null;
  syncedAt: number | null;
  now?: number;
}): SyncView {
  if (!cloud) return noCloud(build);
  const last = syncedAt ? `Last synced ${agoLine(syncedAt, now)}.` : 'Not synced yet.';
  switch (report?.state) {
    case 'noAccount':
      return { title: 'Not signed in to iCloud', detail: `Sign in to iCloud in the Settings app, and check that iCloud is on for NightTurn (tap your name, then iCloud). ${last}`, tone: 'bad' };
    case 'restricted':
      return { title: 'iCloud is restricted on this device', detail: `${last}`, tone: 'bad' };
    case 'unavailable':
      return { title: 'iCloud needs you to sign in again', detail: `Open the Settings app and tap your name to finish signing in to iCloud. ${last}`, tone: 'bad' };
    case 'notSetUp':
      return { title: 'iCloud is not set up for NightTurn', detail: `iCloud turned this build away. ${said(report.error)}${last}`, tone: 'bad' };
    case 'failed':
      return { title: 'iCloud refused the sync', detail: `${said(report.error)}It will try again. ${last}`, tone: 'bad' };
    case 'accountChanged':
      return { title: 'The iCloud account changed', detail: `Sync is paused until you sign back in to the account this library was synced with. ${last}`, tone: 'bad' };
    case 'offline':
      return { title: 'Waiting for a connection', detail: `${report.waiting ? `${report.waiting} ${report.waiting === 1 ? 'change is' : 'changes are'} waiting to send. ` : ''}${last}`, tone: 'accent' };
    case 'partial':
      return { title: 'Synced, with changes still waiting', detail: `${plural(report.waiting, 'change')} will go on the next try. ${said(report.error)}${last}`, tone: 'accent' };
    case 'synced':
      return { title: 'On', detail: last, tone: 'good' };
    default:
      return { title: 'On', detail: syncedAt ? last : 'Waiting for the first sync.', tone: 'dim' };
  }
}
