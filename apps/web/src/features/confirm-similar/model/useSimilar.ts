'use client';

import type { SimilarResponse } from '@foodtaste/contracts';
import { useRef, useState } from 'react';
import { findSimilar, isSimilarConflict, type Similar } from './similar';

/**
 * The "did you mean one of these?" step. `add` looks for similar names first and creates only when
 * there are none, or after the person said theirs is different.
 */
export function useSimilar() {
  const [similar, setSimilar] = useState<Similar[]>();
  const confirmed = useRef(false);

  async function add<T>(
    names: (string | undefined)[],
    look: (name: string) => Promise<SimilarResponse>,
    create: (confirmedNotDuplicate: boolean | undefined) => Promise<T>,
  ): Promise<T | undefined> {
    const sure = confirmed.current;
    confirmed.current = false;
    if (!sure) {
      const found = await findSimilar(names, look);
      if (found.length > 0) {
        setSimilar(found);
        return undefined;
      }
    }
    try {
      return await create(sure || undefined);
    } catch (error) {
      // Someone may have added the same name in the meantime.
      if (sure || !isSimilarConflict(error)) throw error;
      setSimilar(await findSimilar(names, look));
      return undefined;
    }
  }

  return {
    similar,
    add,
    /** The names changed, so the answer no longer applies. */
    reset: () => setSimilar(undefined),
    confirm: () => {
      confirmed.current = true;
    },
  };
}
