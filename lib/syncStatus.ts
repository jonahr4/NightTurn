// What Settings can truthfully say about iCloud. It reports only what the sync layer
// knows: whether this build has iCloud, how the last round ended, and when a round last
// finished (the engine's own `synced_at`). It never invents a time.
import { dayOf } from './dates';
import type { SyncReport } from './sync/types';

export type SyncView = { title: string; detail: string; tone: 'good' | 'accent' | 'dim' | 'bad' };

const clockTime = (at: number) => new Date(at).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });

/** "just now", "12 minutes ago", "Today at 9:41 PM", "Yesterday at ...", or a date. */
export function agoLine(at: number, now = Date.now()): string {
  const mins = Math.floor((now - at) / 60_000);
  if (mins < 1) return 'just now';
  if (mins < 60) return `${mins} ${mins === 1 ? 'minute' : 'minutes'} ago`;
  const day = dayOf(new Date(at).toISOString());
  const today = dayOf(new Date(now).toISOString());
  if (day === today) return `today at ${clockTime(at)}`;
  const yesterday = dayOf(new Date(now - 86_400_000).toISOString());
  if (day === yesterday) return `yesterday at ${clockTime(at)}`;
  return `${new Date(at).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })} at ${clockTime(at)}`;
}

export function syncView({ cloud, report, syncedAt, now = Date.now() }: { cloud: boolean; report: SyncReport | null; syncedAt: number | null; now?: number }): SyncView {
  if (!cloud) return { title: 'iCloud sync is not available here', detail: 'This build has no iCloud. Your library is stored on this device only, so keep a backup.', tone: 'dim' };
  const last = syncedAt ? `Last synced ${agoLine(syncedAt, now)}.` : 'Not synced yet.';
  switch (report?.state) {
    case 'noAccount':
      return { title: 'Not signed in to iCloud', detail: `Sign in to iCloud in the Settings app to sync. ${last}`, tone: 'bad' };
    case 'restricted':
      return { title: 'iCloud is restricted on this device', detail: `${last}`, tone: 'bad' };
    case 'accountChanged':
      return { title: 'The iCloud account changed', detail: `Sync is paused until you sign back in to the account this library was synced with. ${last}`, tone: 'bad' };
    case 'offline':
      return { title: 'Waiting for a connection', detail: `${report.waiting ? `${report.waiting} ${report.waiting === 1 ? 'change is' : 'changes are'} waiting to send. ` : ''}${last}`, tone: 'accent' };
    case 'partial':
      return { title: 'Synced, with changes still waiting', detail: `${report.waiting} ${report.waiting === 1 ? 'change' : 'changes'} will go on the next try. ${last}`, tone: 'accent' };
    case 'synced':
      return { title: 'iCloud sync is on', detail: last, tone: 'good' };
    default:
      return { title: 'iCloud sync is on', detail: syncedAt ? last : 'Waiting for the first sync.', tone: 'dim' };
  }
}
