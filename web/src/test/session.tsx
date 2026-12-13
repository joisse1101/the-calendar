import type { ReactNode } from "react";
import { SessionContext, type Session } from "../session/SessionContext";

/** The session the mock server starts with: this device is alice's, an admin. */
export const TEST_SESSION: Session = {
  name: "alice",
  isAdmin: true,
  names: ["alice", "bob", "carol"],
  refresh: () => {},
};

/** Test wrapper for parts that need a registered device, without a session request. */
export function TestSession({ children, session = TEST_SESSION }: { children: ReactNode; session?: Session }) {
  return <SessionContext.Provider value={session}>{children}</SessionContext.Provider>;
}
