import { describe, expect, test } from '@jest/globals';
import { backupLine, backupName, backupStatus, markBackedUp, snoozeBackup } from '../lib/backup';
import { importLibrary } from '../lib/db/import';
import { readLibrary, readSettings } from '../lib/db/read';
import type { Session } from '../lib/types';
import { memoryDb } from './sqlite';

let n = 0;
const at = (date: string, time = '22:00:00') => ({ id: `s${n++}`, book_id: 'b', date, at: `${date}T${time}.000Z`, pages: 10, start_page: 0, end_page: 10, seconds: 600, pace: 60 }) as Session;

describe('backupStatus', () => {
  test('a recent backup with nothing new: no reminder', () => {
    const s = backupStatus([at('2026-11-01')], { last: '2026-11-20T10:00:00.000Z', snoozed: '' }, '2026-12-09');
    expect(s).toEqual({ last: '2026-11-20', daysAgo: 19, unsaved: 0, remind: false });
  });
  test('30 days since the last backup and new sessions since: remind', () => {
    const s = backupStatus([at('2026-11-01'), at('2026-11-05'), at('2026-12-01')], { last: '2026-11-02T10:00:00.000Z', snoozed: '' }, '2026-12-09');
    expect(s).toMatchObject({ daysAgo: 37, unsaved: 2, remind: true });
  });
  test('old backup but nothing read since: no reminder, there is nothing to lose', () => {
    expect(backupStatus([at('2026-09-01')], { last: '2026-09-02T10:00:00.000Z', snoozed: '' }, '2026-12-09').remind).toBe(false);
  });
  test('never backed up: remind once the oldest session is 30 days old', () => {
    expect(backupStatus([at('2026-11-20')], undefined, '2026-12-09')).toEqual({ last: '', daysAgo: null, unsaved: 1, remind: false });
    expect(backupStatus([at('2026-11-09'), at('2026-12-08')], undefined, '2026-12-09')).toMatchObject({ unsaved: 2, remind: true });
  });
  test('an empty library never reminds', () => {
    expect(backupStatus([], undefined, '2026-12-09')).toEqual({ last: '', daysAgo: null, unsaved: 0, remind: false });
  });
  test('a session later on the day of the backup counts as unsaved', () => {
    expect(backupStatus([at('2026-11-02', '23:30:00')], { last: '2026-11-02T10:00:00.000Z', snoozed: '' }, '2026-12-09')).toMatchObject({ unsaved: 1, remind: true });
  });
  test('snoozed: quiet until the snooze day, then back', () => {
    const b = { last: '2026-10-01T10:00:00.000Z', snoozed: '2026-12-20' };
    expect(backupStatus([at('2026-11-01')], b, '2026-12-09').remind).toBe(false);
    expect(backupStatus([at('2026-11-01')], b, '2026-12-20').remind).toBe(true);
  });
});

describe('backupLine', () => {
  const never = (unsaved: number) => ({ last: '', daysAgo: null, unsaved, remind: true });
  test('never, no iCloud copy: only on this device', () => {
    expect(backupLine(never(3), 'device')).toBe('No backup yet. 3 sessions are only on this device.');
    expect(backupLine(never(1), 'device')).toBe('No backup yet. 1 session is only on this device.');
  });
  test('never, but synced: says iCloud has them too', () => {
    expect(backupLine(never(3), 'icloud')).toBe('No backup file yet. 3 sessions are on this device and in your iCloud.');
    expect(backupLine(never(1), 'icloud')).toBe('No backup file yet. 1 session is on this device and in your iCloud.');
  });
  test('never, and sync is unfinished: claims neither', () => {
    expect(backupLine(never(3), 'unsure')).toBe('No backup yet. 3 sessions logged.');
  });
  test('today, nothing new', () => expect(backupLine({ last: '2026-12-09', daysAgo: 0, unsaved: 0, remind: false }, 'device')).toBe('Last backup today.'));
  test('yesterday, one new', () => expect(backupLine({ last: '2026-12-08', daysAgo: 1, unsaved: 1, remind: false }, 'device')).toBe('Last backup yesterday. 1 session since.'));
  test('weeks ago', () => expect(backupLine({ last: '2026-11-01', daysAgo: 38, unsaved: 12, remind: true }, 'device')).toBe('Last backup 38 days ago. 12 sessions since.'));
  test('nothing read, nothing backed up', () => expect(backupLine({ last: '', daysAgo: null, unsaved: 0, remind: false }, 'device')).toBe('No backup yet.'));
});

describe('saving the backup state', () => {
  test('marking a backup records the moment and clears a snooze', () => {
    const db = memoryDb();
    snoozeBackup(db, '2026-12-01');
    markBackedUp(db, '2026-12-09T03:00:00.000Z');
    expect(readSettings(db).backup).toEqual({ last: '2026-12-09T03:00:00.000Z', snoozed: '' });
  });
  test('snoozing keeps the last backup and quiets it for 30 days', () => {
    const db = memoryDb();
    markBackedUp(db, '2026-10-01T03:00:00.000Z');
    snoozeBackup(db, '2026-12-09');
    expect(readSettings(db).backup).toEqual({ last: '2026-10-01T03:00:00.000Z', snoozed: '2027-01-08' });
  });
  test('no backup state until there is one', () => {
    expect(readSettings(memoryDb()).backup).toBeUndefined();
  });
  test('importing a backup file does not count as having made a backup here', () => {
    const db = memoryDb();
    importLibrary(db, { books: [], laps: [], settings: { backup: { last: '2026-12-01T00:00:00.000Z', snoozed: '' } } });
    expect(readLibrary(db).settings.backup).toBeUndefined();
  });
});

describe('backupName', () => {
  test('dated by the local day', () => expect(backupName('2026-12-09')).toBe('nightturn-backup-2026-12-09.json'));
});
