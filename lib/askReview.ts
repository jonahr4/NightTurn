// Shows Apple's own review prompt when lib/review.ts allows it. Called only from Done on the
// Logged and You finished it sheets.
import * as StoreReview from 'expo-store-review';
import { AppState, Platform } from 'react-native';
import { dayOf } from './dates';
import { goodMoment, mayAsk, readAsks, recordAsk } from './review';
import { database, useStore } from './store';

/** Long enough for the sheet to finish closing. */
const SETTLE = 1000;

/** Returns whether Apple was asked to show the prompt. Apple decides whether it appears. */
export async function askForReview(sessionId: string | undefined): Promise<boolean> {
  const { before, lib } = useStore.getState();
  if (Platform.OS !== 'ios' || !sessionId || !before || !goodMoment(before, lib, sessionId)) return false;
  try {
    await new Promise((done) => setTimeout(done, SETTLE));
    // False in TestFlight, where Apple shows nothing, so no ask is used up.
    if (!(await StoreReview.isAvailableAsync())) return false;
    // Checked last, with nothing awaited before the ask is recorded, so a double tap asks once.
    if (useStore.getState().live || AppState.currentState !== 'active' || !mayAsk(readAsks(database()), dayOf())) return false;
    recordAsk(database(), dayOf());
    await StoreReview.requestReview();
    return true;
  } catch {
    return false; // Never worth an error on screen.
  }
}
