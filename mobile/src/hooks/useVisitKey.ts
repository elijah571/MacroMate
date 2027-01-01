import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';

/**
 * A number that changes each time the user leaves the screen.
 *
 * Screens live in the tab navigator, which keeps them mounted, so their state
 * survives after the user leaves. Use this as a form's `key` to start fresh on
 * the next visit instead of showing old text or a finished "Saving…" state.
 */
export function useVisitKey(): number {
  const [visit, setVisit] = useState(0);
  useFocusEffect(useCallback(() => () => setVisit((value) => value + 1), []));
  return visit;
}
