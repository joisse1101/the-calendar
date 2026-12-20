import type { CameraItem } from "@calendar/shared";
import { useCallback, useEffect, useState } from "react";
import { getCameraDay } from "../api/client";
import { ApiError, NETWORK_FAILURE_STATUS } from "../api/errors";

export type CameraDayState =
  | { status: "loading" }
  | { status: "loaded"; items: CameraItem[] }
  /** No feed is configured. */
  | { status: "off" }
  /** The feed is set up but its folder cannot be read. */
  | { status: "unreadable" }
  /** The server could not be reached. */
  | { status: "offline" }
  /** The server answered with another failure. */
  | { status: "error"; error: ApiError };

export type UseCameraDay = CameraDayState & {
  /** Reads the day again; the status goes back to "loading". */
  retry: () => void;
};

interface Read {
  /** The date and the retry count this answer belongs to. */
  key: string;
  state: CameraDayState;
}

const LOADING: CameraDayState = { status: "loading" };

/** Sorts a failed read into the state the camera screen shows for it. */
export function stateOfFailure(error: unknown): CameraDayState {
  const apiError =
    error instanceof ApiError
      ? error
      : new ApiError(NETWORK_FAILURE_STATUS, "unknown", error instanceof Error ? error.message : "Unexpected error");
  if (apiError.isFeedUnreadable) return { status: "unreadable" };
  if (apiError.isNetworkFailure) return { status: "offline" };
  return { status: "error", error: apiError };
}

/**
 * Reads the camera's items for `date` (YYYY-MM-DD) and reads again when the date changes.
 * An answer for an earlier date is dropped, and a date whose read is still out reports "loading".
 */
export function useCameraDay(date: string): UseCameraDay {
  const [retryCount, setRetryCount] = useState(0);
  const key = `${date}|${retryCount}`;
  const [read, setRead] = useState<Read>({ key, state: LOADING });

  useEffect(() => {
    let isCurrent = true;
    getCameraDay(date).then(
      (body) => {
        if (!isCurrent) return;
        setRead({ key, state: body.state === "off" ? { status: "off" } : { status: "loaded", items: body.items } });
      },
      (error: unknown) => {
        if (isCurrent) setRead({ key, state: stateOfFailure(error) });
      },
    );
    return () => {
      isCurrent = false;
    };
  }, [date, key]);

  const retry = useCallback(() => setRetryCount((count) => count + 1), []);
  // Until this date's read answers, the state still holds the previous date's.
  const state = read.key === key ? read.state : LOADING;
  return { ...state, retry };
}
