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
  /** True from the first successful read of any range on. */
  hasEverLoaded: boolean;
  /** Fetches the range again; the status goes back to "loading" and the loaded events stay. */
  reload: () => void;
  /** Like `reload`, but first forgets every range read, for use after a write. The shown events stay. */
  invalidate: () => void;
}

interface State {
  /** The range the other fields belong to. */
  range: string;
  events: CalendarEvent[];
  status: EventsStatus;
  error: ApiError | undefined;
  hasLoaded: boolean;
}

// One instance, so a caller's effect on `events` does not run again on every render.
const NO_EVENTS: CalendarEvent[] = [];

/** The state of a range that is about to be read; `cached` is its earlier successful read, if any. */
function startRead(range: string, cached: CalendarEvent[] | undefined): State {
  return {
    range,
    events: cached ?? NO_EVENTS,
    status: "loading",
    error: undefined,
    hasLoaded: cached !== undefined,
  };
}

function toApiError(error: unknown): ApiError {
  if (error instanceof ApiError) {
    return error;
  }
  const message = error instanceof Error ? error.message : "Unexpected error";
  return new ApiError(NETWORK_FAILURE_STATUS, "unknown", message);
}

/**
 * Fetches the events that overlap [from, to] and refetches when the range changes.
 * A range never returns another range's events: until its read answers it shows its cached ones, or none.
 */
export function useEvents({ from, to }: DateRange): UseEvents {
  const range = `${from}|${to}`;
  // Every successful read by range, so a range seen before is shown at once, also offline.
  const [cache] = useState(() => new Map<string, CalendarEvent[]>());
  // Counts the calls to `invalidate`. A read from before one may hold what the write replaced,
  // and it can answer before the effect cleanup has discarded it.
  const generation = useRef(0);
  const [state, setState] = useState<State>(() => startRead(range, undefined));
  const [hasEverLoaded, setHasEverLoaded] = useState(false);
  const [reloadCount, setReloadCount] = useState(0);

  useEffect(() => {
    let isCurrent = true;
    const readGeneration = generation.current;
    // A second read of the same range keeps what is shown, even after the cache was emptied.
    setState((previous) =>
      previous.range === range
        ? { ...previous, status: "loading", error: undefined }
        : startRead(range, cache.get(range)),
    );
    listEvents({ from, to }).then(
      (events) => {
        if (!isCurrent || readGeneration !== generation.current) return;
        cache.set(range, events);
        setState({ range, events, status: "success", error: undefined, hasLoaded: true });
        setHasEverLoaded(true);
      },
      (error: unknown) => {
        if (isCurrent) setState((previous) => ({ ...previous, status: "error", error: toApiError(error) }));
      },
    );
    return () => {
      isCurrent = false;
    };
  }, [from, to, range, cache, reloadCount]);

  const reload = useCallback(() => setReloadCount((count) => count + 1), []);
  const invalidate = useCallback(() => {
    generation.current += 1;
    cache.clear();
    reload();
  }, [cache, reload]);

  // Until the effect has caught up with a new range, the state still holds the previous one.
  const { events, status, error, hasLoaded } =
    state.range === range ? state : startRead(range, cache.get(range));

  return { events, status, error, hasLoaded, hasEverLoaded, reload, invalidate };
}
