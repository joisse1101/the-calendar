import { createContext, useContext } from "react";

/** What a registered device knows about itself. */
export interface Session {
  /** The name this device is registered to. */
  name: string;
  isAdmin: boolean;
  /** Every name, in the order added; a name's place in it gives its badge colour. */
  names: readonly string[];
  /**
   * Asks the server for the device's state again, after the current request if one is waiting.
   * The function stays the same between renders.
   */
  refresh: () => void;
}

export const SessionContext = createContext<Session | undefined>(undefined);

/** The registered device's session. Throws outside a provider, where there is none. */
export function useSession(): Session {
  const session = useContext(SessionContext);
  if (!session) {
    throw new Error("useSession needs a SessionContext provider");
  }
  return session;
}

/** The names in the order added, or none outside a provider. */
export function useNames(): readonly string[] {
  return useContext(SessionContext)?.names ?? [];
}
