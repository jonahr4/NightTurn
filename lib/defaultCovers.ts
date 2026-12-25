// One default cover per book, the same on every screen: search, Discover, the book's page and the shelves.
// It is worked out once (Apple Books' artwork, else Google's, else the book's Open Library picture) and kept.
// A reader who picks a cover or an edition replaces it for that book; nothing else ever does.
import { useEffect, useSyncExternalStore } from 'react';
import { bookKey } from './csv';

/** Who a default belongs to: the catalogue work when known, else the title and author. */
export const coverKey = (b: { work?: string; title: string; author?: string }) => b.work || `t:${bookKey(b.title, b.author ?? '')}`;

export type CoverAsk = { key: string; title: string; author: string };

/** Apple answers about 20 lookups a minute: one every three seconds stays inside that. */
export const PACE = 3000;
/** A book neither store had is asked about again after this long. A cover once found never changes. */
const RECHECK = 30 * 864e5;
/** After a failed lookup (offline, a store resting) the queue waits this long before trying again. */
const BACKOFF = 60e3;

export function createDefaultCovers({
  load,
  save,
  lookup,
  known = () => false,
  onFound = () => {},
  wait = (ms) => new Promise((r) => setTimeout(r, ms)),
  now = Date.now,
}: {
  load: () => { key: string; cover: string; at: number }[];
  save: (key: string, cover: string, at: number) => void;
  /** The default for one book: a cover, '' when no store has one, null when it couldn't be asked. */
  lookup: (b: CoverAsk) => Promise<string | null>;
  /** Whether a lookup would be answered from the phone, with no pause needed after it. */
  known?: (b: CoverAsk) => boolean;
  onFound?: (key: string, cover: string) => void;
  wait?: (ms: number) => Promise<unknown>;
  now?: () => number;
}) {
  let saved: Map<string, { cover: string; at: number }> | null = null;
  const all = () => (saved ??= new Map(load().map((r) => [r.key, { cover: r.cover, at: r.at }])));
  /** Books whose lookup failed this time round: they show their own picture until a later try works. */
  const failed = new Set<string>();
  const listeners = new Set<() => void>();
  const tell = () => listeners.forEach((l) => l());
  let queue: CoverAsk[] = [];
  let running = false;

  /** The default as known now: a cover, '' for none (the book's own picture stands in), undefined while unknown. */
  function peek(key: string): string | undefined {
    const s = all().get(key);
    if (s) return s.cover;
    return failed.has(key) ? '' : undefined;
  }

  /** Ask for a book's default. `first` puts it ahead of the queue: a book on screen before the shelves warming up. */
  function request(b: CoverAsk, first = true) {
    const s = all().get(b.key);
    if (s && (s.cover || now() - s.at < RECHECK)) return;
    const i = queue.findIndex((q) => q.key === b.key);
    if (i >= 0 && !first) return;
    if (i >= 0) queue.splice(i, 1);
    if (first) queue.unshift(b);
    else queue.push(b);
    void run();
  }

  async function run() {
    if (running) return;
    running = true;
    try {
      while (queue.length) {
        const b = queue.shift()!;
        const free = known(b);
        let cover: string | null = null;
        try {
          cover = await lookup(b);
        } catch {
          cover = null;
        }
        if (cover === null) {
          failed.add(b.key);
          tell();
          await wait(BACKOFF);
          continue;
        }
        failed.delete(b.key);
        all().set(b.key, { cover, at: now() });
        save(b.key, cover, now());
        if (cover) onFound(b.key, cover);
        tell();
        if (!free) await wait(PACE);
      }
    } finally {
      running = false;
    }
  }

  const subscribe = (l: () => void) => {
    listeners.add(l);
    return () => void listeners.delete(l);
  };

  /** Clear a failed mark so the next request tries again (the app came back online). */
  const retry = () => {
    failed.clear();
    tell();
  };

  return { peek, request, subscribe, retry, pending: () => queue.length };
}

export type DefaultCovers = ReturnType<typeof createDefaultCovers>;

/**
 * The default cover for one book, or null to leave the book's own cover as it is. `ready` is false while it is
 * still being looked up for the first time.
 */
export function useDefaultCoverFrom(store: DefaultCovers, ask: CoverAsk | null): { ready: boolean; cover: string } {
  const key = ask?.key ?? '';
  const value = useSyncExternalStore(store.subscribe, () => (key ? store.peek(key) : ''));
  useEffect(() => {
    if (ask) store.request(ask);
    // The key names the book; title and author only travel with it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  return value === undefined ? { ready: false, cover: '' } : { ready: true, cover: value };
}
