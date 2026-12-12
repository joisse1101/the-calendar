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
  /** Fetches the range again; the status goes back to "loading". */
  reload: () => void;
}

interface State {
  events: CalendarEvent[];
  status: EventsStatus;
  error: ApiError | undefined;
}

const LOADING: State = { events: [], status: "loading", error: undefined };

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

  useEffect(() => {
    let isCurrent = true;
    setState(LOADING);
    listEvents({ from, to }).then(
      (events) => {
        if (isCurrent) setState({ events, status: "success", error: undefined });
      },
      (error: unknown) => {
        if (isCurrent) setState({ events: [], status: "error", error: toApiError(error) });
      },
    );
    return () => {
      isCurrent = false;
    };
  }, [from, to, reloadCount]);

  const reload = useCallback(() => setReloadCount((count) => count + 1), []);

  return { ...state, reload };
}
