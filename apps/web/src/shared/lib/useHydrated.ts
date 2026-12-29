'use client';

import { useSyncExternalStore } from 'react';

const never = () => () => {};

/** False in the HTML from the server, true once scripts run and forms can be handled. */
export function useHydrated() {
  return useSyncExternalStore(
    never,
    () => true,
    () => false,
  );
}
