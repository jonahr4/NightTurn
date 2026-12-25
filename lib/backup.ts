// When the last backup was exported, and whether to remind. Local only: a date in settings.
import { addDays, dayOf, daysBetween } from './dates';
import { plural } from './format';
import type { Db } from './db/driver';
import { setSetting } from './db/write';
import type { LibraryPlace } from './syncStatus';
import type { Session, Settings } from './types';

/** Days after the last backup (or the oldest unsaved session) before reminding. */
export const REMIND_AFTER = 30;

export type BackupStatus = { last: string; daysAgo: number | null; unsaved: number; remind: boolean };

export function backupStatus(sessions: Session[], backup: Settings['backup'], today = dayOf()): BackupStatus {
  const lastAt = backup?.last || '';
  const unsavedList = lastAt ? sessions.filter((s) => s.at > lastAt) : sessions;
  const last = lastAt ? dayOf(lastAt) : '';
  const daysAgo = last ? daysBetween(last, today) : null;
  const since = last || unsavedList.reduce((m, s) => (!m || s.date < m ? s.date : m), '');
  const old = !!since && daysBetween(since, today) >= REMIND_AFTER;
  const snoozed = !!backup?.snoozed && today < backup.snoozed;
  return { last, daysAgo, unsaved: unsavedList.length, remind: unsavedList.length > 0 && old && !snoozed };
}

/** `place` is where the sessions are (`libraryPlace`): only a library with no iCloud copy is "only on this device". */
export function backupLine({ daysAgo, unsaved }: BackupStatus, place: LibraryPlace) {
  if (daysAgo === null) {
    if (!unsaved) return 'No backup yet.';
    const sessions = `${plural(unsaved, 'session')} ${unsaved === 1 ? 'is' : 'are'}`;
    if (place === 'icloud') return `No backup file yet. ${sessions} on this device and in your iCloud.`;
    if (place === 'device') return `No backup yet. ${sessions} only on this device.`;
    return `No backup yet. ${plural(unsaved, 'session')} logged.`;
  }
  const when = daysAgo <= 0 ? 'today' : daysAgo === 1 ? 'yesterday' : `${daysAgo} days ago`;
  return `Last backup ${when}.${unsaved ? ` ${plural(unsaved, 'session')} since.` : ''}`;
}

/** After a full JSON export. */
export function markBackedUp(db: Db, now = new Date().toISOString()) {
  setSetting(db, 'backup', { last: now, snoozed: '' });
}

/** "Not now" on the reminder: quiet for another REMIND_AFTER days. */
export function snoozeBackup(db: Db, today = dayOf()) {
  const current = db.getAllSync<{ value: string }>("SELECT value FROM settings WHERE key = 'backup'", [])[0];
  const last = current ? (JSON.parse(current.value).last as string) || '' : '';
  setSetting(db, 'backup', { last, snoozed: addDays(today, REMIND_AFTER) });
}

/** The file name a full backup gets, e.g. nightturn-backup-2026-12-09.json. */
export const backupName = (today = dayOf()) => `nightturn-backup-${today}.json`;
