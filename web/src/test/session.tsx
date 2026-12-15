import type { ReactNode } from "react";
import { SessionContext, type Session } from "../session/SessionContext";

/** The session the mock server starts with: this device is alice's, an admin. */
export const TEST_SESSION: Session = {
  nameId: 1,
  name: "alice",
  isAdmin: true,
  names: [
    { id: 1, name: "alice", isDisabled: false, colour: "blue" },
    { id: 2, name: "bob", isDisabled: false, colour: "purple" },
    { id: 3, name: "carol", isDisabled: false, colour: "coral" },
  ],
  refresh: () => {},
  update: () => {},
};

/** Test wrapper for parts that need a registered device, without a session request. */
export function TestSession({ children, session = TEST_SESSION }: { children: ReactNode; session?: Session }) {
  return <SessionContext.Provider value={session}>{children}</SessionContext.Provider>;
}
