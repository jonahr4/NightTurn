// Where the links on a book lead: its author, a subject, its series, and your own copy of it.
// Every one is a push, so the page it was tapped on is still there, as it was, one step back.
import { useNavigation, useRoute, useRouter } from 'expo-router';
import { createContext, useContext } from 'react';

/**
 * True on everything drawn in the Discover book sheet (screens/FoundLayout). The sheet has a stack of its
 * own, app/found/, with a copy of each of these routes: a page pushed on the app's stack from inside a
 * sheet would come up as another sheet with no back arrow.
 */
export const InBookSheet = createContext(false);

export function usePlaces() {
  const router = useRouter();
  const inside = useContext(InBookSheet);
  return {
    author: (author: string, name: string) => router.push({ pathname: inside ? '/found/by' : '/by', params: { author, name } }),
    subject: (subject: string) => router.push({ pathname: inside ? '/found/by' : '/by', params: { subject } }),
    series: (name: string) => router.push({ pathname: inside ? '/found/series' : '/series', params: { name } }),
    book: (id: string) => router.push(inside ? `/found/book/${id}` : `/book/${id}`),
    badges: () => router.push(inside ? '/found/badges' : '/badges'),
  };
}

/** Whether this page was opened from another one in the same stack, so its header has a back arrow. */
export function useDeeper() {
  const navigation = useNavigation();
  const route = useRoute();
  return navigation.getState()?.routes[0]?.key !== route.key;
}
