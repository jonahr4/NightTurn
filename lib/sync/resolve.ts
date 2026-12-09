// Two versions of one record: which one stands. Pure, and the same answer on every device.
import type { SyncRecord } from './types';

type Versioned = Pick<SyncRecord, 'version' | 'device'>;

/** True if `a` is the later version. Equal versions fall to the device id, so ties agree everywhere. */
export const isNewer = (a: Versioned, b: Versioned) => (a.version !== b.version ? a.version > b.version : a.device > b.device);

const BOOKMARK = ['current_page', 'shelf', 'finished'] as const;

/**
 * - Sessions and notes: a deletion beats an edit, whatever the versions.
 * - Books: the later version stands, but the bookmark (page, shelf, finish date) comes from
 *   whichever side read further, so a conflict never moves progress backwards.
 * - Everything else: the later version stands.
 * `merged` means the result is neither input and needs a version of its own.
 */
export function resolve(local: SyncRecord, remote: SyncRecord): { winner: SyncRecord; merged: boolean } {
  if ((local.kind === 'session' || local.kind === 'note') && local.deleted !== remote.deleted) return { winner: local.deleted ? local : remote, merged: false };
  const [winner, other] = isNewer(local, remote) ? [local, remote] : [remote, local];
  if (winner.kind === 'book' && !winner.deleted && !other.deleted && Number(other.fields?.current_page) > Number(winner.fields?.current_page)) {
    const fields = { ...winner.fields };
    for (const k of BOOKMARK) fields[k] = other.fields![k];
    return { winner: { ...winner, fields }, merged: true };
  }
  return { winner, merged: false };
}
