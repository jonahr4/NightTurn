import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { AppState } from 'react-native';
import { dayOf } from '../lib/dates';

/** The clock, re-read while `running` so elapsed time redraws. Time itself comes from timestamps. */
export function useNow(running: boolean, every = 250) {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    setNow(Date.now());
    if (!running) return;
    const timer = setInterval(() => setNow(Date.now()), every);
    return () => clearInterval(timer);
  }, [running, every]);
  return now;
}

/** Today's date, refreshed when the app comes back or midnight passes. */
export function useToday() {
  const [today, setToday] = useState(dayOf);
  useEffect(() => {
    const check = () => setToday(dayOf());
    const sub = AppState.addEventListener('change', check);
    const timer = setInterval(check, 60_000);
    return () => {
      sub.remove();
      clearInterval(timer);
    };
  }, []);
  return today;
}

/** Run something that may reject the input, keeping the reason to show under the form. */
export function useAttempt() {
  const [error, setError] = useState('');
  const attempt = (fn: () => void) => {
    try {
      setError('');
      fn();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  };
  return { error, setError, attempt };
}

export function useClose() {
  const router = useRouter();
  return () => (router.canGoBack() ? router.back() : router.replace('/'));
}
