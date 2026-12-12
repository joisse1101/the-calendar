import type { CalendarEvent } from "@calendar/shared";
import { useCallback, useEffect, useState } from "react";
import { listEvents, type DateRange } from "../api/client";
import { ApiError, NETWORK_FAILURE_STATUS } from "../api/errors";

export type EventsStatus = "loading" | "success" | "error";

export interface UseEvents {
  events: CalendarEvent[];
  status: EventsStatus;
  /** Set when status is "error". */
  error: ApiError | undefined;
  /** True once a read of the current range has succeeded; later failed reads keep those events. */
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
  // A new range starts empty; a reload of the same range keeps what was loaded.
  const [loadedRange, setLoadedRange] = useState(`${from}|${to}`);

  useEffect(() => {
    let isCurrent = true;
    const key = `${from}|${to}`;
    if (key !== loadedRange) {
      setLoadedRange(key);
      setState(LOADING);
    } else {
      setState((previous) => ({ ...previous, status: "loading", error: undefined }));
    }
    listEvents({ from, to }).then(
      (events) => {
        if (isCurrent) setState({ events, status: "success", error: undefined, hasLoaded: true });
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
