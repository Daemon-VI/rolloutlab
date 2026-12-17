import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { readSession, setSessionExpiredHandler, writeSession } from './api/client';
import type { Session } from './api/types';

interface SessionValue {
  session: Session | null;
  setSession: (session: Session | null) => void;
}

const SessionContext = createContext<SessionValue | null>(null);

export function SessionProvider({ children }: { children: ReactNode }) {
  const [session, setState] = useState(readSession);

  const setSession = (next: Session | null) => {
    writeSession(next);
    setState(next);
  };

  useEffect(() => {
    setSessionExpiredHandler(() => setSession(null));
  }, []);

  return <SessionContext value={{ session, setSession }}>{children}</SessionContext>;
}

export function useSession() {
  const value = useContext(SessionContext);
  if (!value) throw new Error('useSession must be used inside SessionProvider');
  return value;
}
