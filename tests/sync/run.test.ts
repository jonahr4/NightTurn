// When sync runs: one round at a time, folded together after a burst of edits.
import { afterEach, beforeEach, describe, expect, jest, test } from '@jest/globals';
import { importLibrary } from '../../lib/db/import';
import * as W from '../../lib/db/write';
import { createSyncRunner } from '../../lib/sync/run';
import type { SyncReport } from '../../lib/sync/types';
import { FakeCloud } from '../helpers/cloud';
import { memoryDb, seed } from '../sqlite';

const T = Date.parse('2026-12-09T03:00:00Z');

function setup(delay = 2000) {
  const cloud = new FakeCloud();
  const { transport, link } = cloud.connect();
  const db = memoryDb();
  importLibrary(db, seed());
  const reports: SyncReport[] = [];
  const pulled = jest.fn();
  const runner = createSyncRunner({ db: () => db, transport, now: () => T, onPulled: pulled, onReport: (r) => reports.push(r), delay });
  return { cloud, link, db, runner, reports, pulled };
}

describe('sync runner', () => {
  test('a request runs one round and reports it', async () => {
    const { runner, reports, cloud } = setup();
    const report = await runner.request();
    expect(report.state).toBe('synced');
    expect(report.pushed).toBeGreaterThan(0);
    expect(reports).toEqual([report]);
    expect(cloud.records.size).toBe(report.pushed);
  });

  test('requests during a round share it, then run once more', async () => {
    const { runner, reports, cloud } = setup();
    const first = runner.request();
    const second = runner.request();
    const third = runner.request();
    await Promise.all([first, second, third]);
    expect(second).toBe(first);
    expect(reports).toHaveLength(2);
    expect(cloud.calls.account).toBe(2);
  });

  test('another device’s change refreshes the snapshot; nothing new does not', async () => {
    const { runner, pulled, cloud } = setup();
    await runner.request();
    expect(pulled).not.toHaveBeenCalled();
    const other = memoryDb();
    importLibrary(other, seed());
    W.updateBook(other, 'b1', { title: 'Changed elsewhere' });
    const ipad = createSyncRunner({ db: () => other, transport: cloud.connect().transport, now: () => T + 1000 });
    await ipad.request();
    await runner.request();
    expect(pulled).toHaveBeenCalledTimes(1);
  });

  test('offline comes back as a report, not an error', async () => {
    const { runner, link } = setup();
    link.online = false;
    await expect(runner.request()).resolves.toMatchObject({ state: 'offline' });
  });

  describe('after edits', () => {
    beforeEach(() => {
      jest.useFakeTimers();
    });
    afterEach(() => {
      jest.useRealTimers();
    });

    test('a burst of edits syncs once, after the last', async () => {
      const { runner, reports } = setup(2000);
      runner.soon();
      jest.advanceTimersByTime(1500);
      runner.soon();
      jest.advanceTimersByTime(1500);
      runner.soon();
      expect(reports).toHaveLength(0);
      await jest.advanceTimersByTimeAsync(2000);
      expect(reports).toHaveLength(1);
    });

    test('a request now cancels the pending one', async () => {
      const { runner, reports } = setup(2000);
      runner.soon();
      await runner.request();
      await jest.advanceTimersByTimeAsync(5000);
      expect(reports).toHaveLength(1);
    });

    test('stop drops a pending sync', async () => {
      const { runner, reports } = setup(2000);
      runner.soon();
      runner.stop();
      await jest.advanceTimersByTimeAsync(5000);
      expect(reports).toHaveLength(0);
    });
  });
});
