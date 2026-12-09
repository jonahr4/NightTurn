// When sync runs: one round at a time, again if something changed while it ran, and
// shortly after an edit rather than on every keystroke of one.
import type { Db } from '../db/driver';
import { syncOnce } from './engine';
import type { SyncReport, Transport } from './types';

type Options = {
  db: () => Db;
  transport: Transport;
  now?: () => number;
  /** Something arrived from another device; the snapshot needs reading again. */
  onPulled?: () => void;
  onReport?: (report: SyncReport) => void;
  /** How long after an edit to wait for the next one. */
  delay?: number;
};

export function createSyncRunner({ db, transport, now = Date.now, onPulled, onReport, delay = 2000 }: Options) {
  let running: Promise<SyncReport> | null = null;
  let again = false;
  let timer: ReturnType<typeof setTimeout> | null = null;

  async function round(): Promise<SyncReport> {
    let report: SyncReport;
    do {
      again = false;
      report = await syncOnce(db(), transport, now());
      if (report.pulled) onPulled?.();
      onReport?.(report);
    } while (again);
    return report;
  }

  /** Sync now, or once more after the round already running. */
  function request(): Promise<SyncReport> {
    if (timer) clearTimeout(timer);
    timer = null;
    if (running) {
      again = true;
      return running;
    }
    running = round().finally(() => {
      running = null;
    });
    return running;
  }

  /** Sync after `delay`, unless another edit comes first. */
  function soon() {
    if (timer) clearTimeout(timer);
    timer = setTimeout(() => {
      timer = null;
      request().catch(() => {});
    }, delay);
  }

  function stop() {
    if (timer) clearTimeout(timer);
    timer = null;
  }

  return { request, soon, stop };
}
