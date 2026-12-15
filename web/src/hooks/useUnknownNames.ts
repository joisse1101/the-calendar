import type { CalendarEvent } from "@calendar/shared";
import { useContext, useEffect, useRef } from "react";
import { SessionContext } from "../session/SessionContext";

/**
 * The session is read once, so an event can name someone (in its people or as its last editor) added since. Asks for the session
 * again for each such id, once: an id the answer still lacks is not asked about twice.
 */
export function useUnknownNames(events: readonly CalendarEvent[]): void {
  const session = useContext(SessionContext);
  const askedRef = useRef(new Set<number>());
  useEffect(() => {
    if (!session) return;
    const known = new Set(session.names.map((entry) => entry.id));
    const unknown = events
      .flatMap((event) => (event.updatedBy === null ? event.people : [...event.people, event.updatedBy]))
      .filter((id) => !known.has(id) && !askedRef.current.has(id));
    if (unknown.length === 0) return;
    for (const id of unknown) askedRef.current.add(id);
    session.refresh();
  }, [events, session]);
}
