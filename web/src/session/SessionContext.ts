import type { DeviceSession, SessionName } from "@calendar/shared";
import { createContext, useContext } from "react";

/** The registered variant of a device's state. */
export type RegisteredState = Extract<DeviceSession, { status: "registered" }>;

/** What a registered device knows about itself. */
export interface Session {
  /** The name this device is registered to. */
  /** The id of that name, as `people` lists use it. */
  nameId: number;
  name: string;
  isAdmin: boolean;
  /** Every name, disabled ones included, in id order, which is the order added. */
  names: readonly SessionName[];
  /**
   * Asks the server for the device's state again, after the current request if one is waiting.
   * The function stays the same between renders.
   */
  refresh: () => void;
  /**
   * Replaces the session with a registered state the caller already holds, such as the answer to
   * a profile update. The function stays the same between renders.
   */
  update: (state: RegisteredState) => void;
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

const NO_NAMES: readonly SessionName[] = [];

/** Every name with its id, disabled ones included, in id order, or none outside a provider. */
export function useSessionNames(): readonly SessionName[] {
  return useContext(SessionContext)?.names ?? NO_NAMES;
}

/**
 * The names as text in the order added, or none outside a provider. A name's place in this list
 * gives its badge colour.
 */
export function useNames(): readonly string[] {
  return useContext(SessionContext)?.names.map((entry) => entry.name) ?? [];
}
