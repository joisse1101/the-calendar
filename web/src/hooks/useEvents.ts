import type { CalendarEvent } from "@calendar/shared";
import { useCallback, useEffect, useRef, useState } from "react";
import { listEvents, type DateRange } from "../api/client";
import { ApiError, NETWORK_FAILURE_STATUS } from "../api/errors";

export type EventsStatus = "loading" | "success" | "error";

export interface UseEvents {
  events: CalendarEvent[];
  status: EventsStatus;
  /** Set when status is "error". */
  error: ApiError | undefined;
  /** True when `events` holds a successful read of the current range; later failed reads keep those events. */
  hasLoaded: boolean;
  /** Fetches the range again; the status goes back to "loading" and the loaded events stay. */
  reload: () => void;
}

interface State {
  events: CalendarEvent[];
  status: EventsStatus;
  error: ApiError | undefined;
  hasLoaded: boolean;
}

const LOADING: State = { events: [], status: "loading", error: undefined, hasLoaded: false };

function toApiError(error: unknown): ApiError {
  if (error instanceof ApiError) {
    return error;
  }
  const message = error instanceof Error ? error.message : "Unexpected error";
  return new ApiError(NETWORK_FAILURE_STATUS, "unknown", message);
}

/** Fetches the events that overlap [from, to] and refetches when the range changes. */
export function useEvents({ from, to }: DateRange): UseEvents {
  const [state, setState] = useState<State>(LOADING);
  const [reloadCount, setReloadCount] = useState(0);
  const lastRead = useRef<{ range: string; events: CalendarEvent[] }>(undefined);

  useEffect(() => {
    let isCurrent = true;
    const range = `${from}|${to}`;
    // The last successful read comes back with its range, so an offline move away and back still shows it.
    const kept = lastRead.current?.range === range ? lastRead.current.events : undefined;
    setState(kept ? { events: kept, status: "loading", error: undefined, hasLoaded: true } : LOADING);
    listEvents({ from, to }).then(
      (events) => {
        if (!isCurrent) return;
        lastRead.current = { range, events };
        setState({ events, status: "success", error: undefined, hasLoaded: true });
      },
      (error: unknown) => {
        if (isCurrent) setState((previous) => ({ ...previous, status: "error", error: toApiError(error) }));
      },
    );
    return () => {
      isCurrent = false;
    };
  }, [from, to, reloadCount]);

  const reload = useCallback(() => setReloadCount((count) => count + 1), []);

  return { ...state, reload };
}
