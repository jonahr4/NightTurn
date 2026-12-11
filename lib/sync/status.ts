// What Settings says about iCloud sync. Plain words for each state the engine reports,
// always ending on what it means for the reader's library.
import type { SyncReport } from './types';

export type SyncView = { title: string; body: string; tone: 'good' | 'dim' | 'bad' };

const unit = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;

/** "5 minutes ago". A time ahead of this clock (another device's) reads as just now. */
export function ago(then: number, now: number): string {
  if (!Number.isFinite(then)) return 'never';
  const minutes = Math.floor((now - then) / 60_000);
  if (minutes < 1) return 'just now';
  if (minutes < 60) return `${unit(minutes, 'minute')} ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${unit(hours, 'hour')} ago`;
  return `${unit(Math.floor(hours / 24), 'day')} ago`;
}

type Input = {
  /** This build has the iCloud module (an iOS build with the capability). */
  available: boolean;
  /** The last round's report, or null before the first round since launch. */
  report: SyncReport | null;
  /** When a round last finished, from the database, so it survives relaunching. */
  syncedAt: number | null;
  now: number;
};

export function describeSync({ available, report, syncedAt, now }: Input): SyncView {
  const last = syncedAt ? `Last synced ${ago(syncedAt, now)}.` : '';
  const join = (...parts: string[]) => parts.filter(Boolean).join(' ');
  if (!available) return { title: 'Off in this build', body: 'This copy of the app has no iCloud, so your library is stored only on this device.', tone: 'dim' };
  if (!report) return { title: 'On', body: join(last, last ? 'Checking iCloud now.' : 'Checking iCloud for the first time.'), tone: 'dim' };
  switch (report.state) {
    case 'synced':
      return { title: 'On', body: join(last || 'Synced just now.', 'Your iPhone and iPad signed in to the same iCloud show the same library.'), tone: 'good' };
    case 'partial':
      return { title: 'On', body: join(last, report.waiting === 1 ? '1 change is still waiting and will be sent next time.' : `${report.waiting} changes are still waiting and will be sent next time.`), tone: 'dim' };
    case 'offline':
      return {
        title: "Can't reach iCloud",
        body: join(report.waiting ? `${unit(report.waiting, 'change')} ${report.waiting === 1 ? 'is' : 'are'} kept on this phone and will go up when iCloud is back.` : 'Anything you log is kept on this phone and goes up when iCloud is back.', last),
        tone: 'dim',
      };
    case 'noAccount':
      return {
        title: 'Off: no iCloud account',
        body: 'This phone is not signed in to iCloud, or iCloud is turned off for this app, so your library stays on this phone only. To sync, sign in at the top of the Settings app.',
        tone: 'dim',
      };
    case 'restricted':
      return { title: 'Off: iCloud is restricted', body: 'Screen Time or a device profile is blocking iCloud for this app, so your library stays on this phone only.', tone: 'dim' };
    case 'accountChanged':
      return {
        title: 'Paused: a different iCloud account',
        body: 'This phone is now signed in to a different iCloud account from the one this library syncs with. Sync is paused so two libraries never mix. Nothing on this phone has changed. Sign back in to the first account to pick up again.',
        tone: 'bad',
      };
  }
}
