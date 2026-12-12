import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";

export interface Connection {
  /** True after a read failed because the server could not be reached, or the browser said it went offline. */
  offline: boolean;
  /** Tell the connection how the latest read ended: true when the server answered, false when it was unreachable. */
  reportRead: (reachable: boolean) => void;
}

const ONLINE: Connection = { offline: false, reportRead: () => {} };

export const ConnectionContext = createContext<Connection | undefined>(undefined);

/**
 * Holds the online or offline state for the page. A failed read decides it, because the browser's own
 * flag can say "online" while the server is down; the browser's offline event only adds to that.
 * A successful read clears it. The browser's online event does not clear it: the page refetches then.
 */
export function ConnectionProvider({ children }: { children: ReactNode }) {
  const [offline, setOffline] = useState(false);
  const reportRead = useCallback((reachable: boolean) => setOffline(!reachable), []);

  useEffect(() => {
    const goOffline = () => setOffline(true);
    window.addEventListener("offline", goOffline);
    return () => window.removeEventListener("offline", goOffline);
  }, []);

  const value = useMemo<Connection>(() => ({ offline, reportRead }), [offline, reportRead]);
  return <ConnectionContext.Provider value={value}>{children}</ConnectionContext.Provider>;
}

/** The connection state; outside a provider the connection counts as online. */
export function useConnection(): Connection {
  return useContext(ConnectionContext) ?? ONLINE;
}
