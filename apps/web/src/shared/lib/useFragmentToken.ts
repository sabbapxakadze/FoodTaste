'use client';

import { useEffect, useState } from 'react';

// Kept in memory only, so that changing the language does not lose the link's token.
const held = new Map<string, string>();

/**
 * Reads `#token=...` and takes it out of the address bar and history.
 * `undefined` while looking, `null` when there is no token.
 */
export function useFragmentToken(page: string) {
  const [token, setToken] = useState<string | null>();

  useEffect(() => {
    function read() {
      const found = new URLSearchParams(window.location.hash.slice(1)).get('token');
      if (found) {
        held.set(page, found);
        window.history.replaceState(null, '', window.location.pathname + window.location.search);
      }
      setToken(held.get(page) ?? null);
    }
    read();
    // A second link opened in the same tab changes only the fragment.
    window.addEventListener('hashchange', read);
    return () => window.removeEventListener('hashchange', read);
  }, [page]);

  return { token, discard: () => void held.delete(page) };
}
