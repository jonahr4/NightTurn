// Keeps one Live Activity in step with the live session: starts it, updates it when something
// it shows changes, and ends it. Knows nothing about iOS; `start.ios.ts` hands it the real thing.
import type { ActivityProps, ActivityView } from './state';

export type Shown = {
  update(props: ActivityProps, behindAt: number | null): Promise<void>;
  end(): Promise<void>;
};
export type ActivityPort = {
  /** Activities iOS still shows, including ones from before the app was relaunched. */
  existing(): Shown[];
  /** Throws when Live Activities are off in iOS Settings, or the app is not in front. */
  start(props: ActivityProps, behindAt: number | null): Shown;
};

/** iOS can leave a call unanswered in an app it started in the background. Then the next one goes ahead. */
const PATIENCE = 2000;

export function createController(port: ActivityPort) {
  let shown: Shown | null = null;
  /** The session `shown` belongs to. Kept after a swipe away, so a dismissed one stays gone. */
  let session: string | null = null;
  let sent = '';
  let queue: Promise<unknown> = Promise.resolve();

  // One call to iOS at a time, in order. A dismissed activity rejects; there is nothing to do about it.
  const then = (step: () => Promise<void>) => {
    queue = queue
      .then(() => {
        let timer: ReturnType<typeof setTimeout>;
        const waited = new Promise<void>((done) => (timer = setTimeout(done, PATIENCE)));
        return Promise.race([step(), waited]).finally(() => clearTimeout(timer));
      })
      .catch(() => {});
  };
  const existing = () => {
    try {
      return port.existing();
    } catch {
      return [];
    }
  };

  /** `view` is what should be on the Lock Screen now, or null for nothing. */
  function show(view: ActivityView | null) {
    if (!view) {
      const all = new Set([...existing(), ...(shown ? [shown] : [])]);
      shown = null;
      session = null;
      sent = '';
      for (const a of all) then(() => a.end());
      return;
    }
    const next = JSON.stringify([view.props, view.behindAt]);
    if (session === view.sessionId) {
      if (next === sent) return;
      sent = next;
      const mine = shown!;
      then(() => mine.update(view.props, view.behindAt));
      return;
    }
    // Relaunched mid-session: take over the one iOS kept. A live session is never replaced
    // without ending first, so any other activity here is this session's too.
    const [kept, ...extra] = session === null ? existing() : [];
    if (session !== null && shown) {
      const old = shown;
      then(() => old.end());
    }
    for (const a of extra) then(() => a.end());
    try {
      shown = kept ?? port.start(view.props, view.behindAt);
    } catch {
      // Not allowed right now. The next change, or the next time the app opens, tries again.
      shown = null;
      session = null;
      return;
    }
    session = view.sessionId;
    sent = next;
    if (kept) then(() => kept.update(view.props, view.behindAt));
  }

  /** Settles once everything asked for so far has reached iOS. */
  return { show, settled: () => queue.then(() => {}) };
}
