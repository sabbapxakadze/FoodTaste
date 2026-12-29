'use client';

import type { MeResponse } from '@foodtaste/contracts';
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { api, ApiError } from '../../../shared/api';

export type SessionState =
  | { status: 'loading' }
  | { status: 'signed-out' }
  /** The server could not say; the person may well be signed in. */
  | { status: 'error' }
  | { status: 'signed-in'; me: MeResponse };

type Session = SessionState & {
  /** Asks the server again who is signed in. */
  reload: () => Promise<void>;
  setMe: (me: MeResponse) => void;
};

const SessionContext = createContext<Session | undefined>(undefined);

export function SessionProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<SessionState>({ status: 'loading' });
  // Only the newest question may change the state.
  const latest = useRef(0);

  const reload = useCallback(async () => {
    const question = ++latest.current;
    let next: SessionState;
    try {
      next = { status: 'signed-in', me: await api.getMe() };
    } catch (error) {
      const signedOut = error instanceof ApiError && error.code === 'unauthorized';
      next = { status: signedOut ? 'signed-out' : 'error' };
    }
    if (question === latest.current) setState(next);
  }, []);

  const setMe = useCallback((me: MeResponse) => setState({ status: 'signed-in', me }), []);

  useEffect(() => {
    const stopListening = api.onSessionEnd(() => {
      latest.current++;
      setState({ status: 'signed-out' });
    });
    void reload();
    return stopListening;
  }, [reload]);

  return (
    <SessionContext.Provider value={{ ...state, reload, setMe }}>{children}</SessionContext.Provider>
  );
}

export function useSession() {
  const session = useContext(SessionContext);
  if (!session) throw new Error('useSession needs SessionProvider');
  return session;
}
