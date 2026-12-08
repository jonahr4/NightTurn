import { useCallback, useEffect, useRef, useState } from 'react';

/** A lookup with its three states. A newer request always wins. */
export function useAsync<T>(task: (() => Promise<T>) | null, key: string) {
  const [state, setState] = useState<{ data: T | null; loading: boolean; error: string }>({ data: null, loading: !!task, error: '' });
  const ticket = useRef(0);
  const latest = useRef(task);
  latest.current = task;
  const reload = useCallback(() => {
    const mine = ++ticket.current;
    const run = latest.current;
    if (!run) return setState({ data: null, loading: false, error: '' });
    setState({ data: null, loading: true, error: '' });
    run().then(
      (data) => mine === ticket.current && setState({ data, loading: false, error: '' }),
      (e) => mine === ticket.current && setState({ data: null, loading: false, error: e instanceof Error ? e.message : String(e) }),
    );
  }, []);
  useEffect(() => {
    reload();
    return () => void ticket.current++;
  }, [key, reload]);
  return { ...state, reload };
}
