import type { ChangeLogEntry } from "@calendar/shared";
import { useCallback, useEffect, useState } from "react";
import { listChangeLog } from "../api/client";
import { ApiError, NETWORK_FAILURE_STATUS } from "../api/errors";

export type ChangeLogStatus = "loading" | "success" | "error";

export interface UseChangeLog {
  /** Newest first, as the server returns them. */
  entries: ChangeLogEntry[];
  status: ChangeLogStatus;
  /** Set when status is "error". */
  error: ApiError | undefined;
  /** Fetches the log again and replaces the entries. Shown entries stay until the answer arrives. */
  reload: () => void;
}

interface State {
  entries: ChangeLogEntry[];
  status: ChangeLogStatus;
  error: ApiError | undefined;
}

function toApiError(error: unknown): ApiError {
  if (error instanceof ApiError) {
    return error;
  }
  const message = error instanceof Error ? error.message : "Unexpected error";
  return new ApiError(NETWORK_FAILURE_STATUS, "unknown", message);
}

/** Fetches the newest `limit` change log entries, and again whenever `reload` is called. */
export function useChangeLog(limit?: number): UseChangeLog {
  const [state, setState] = useState<State>({ entries: [], status: "loading", error: undefined });
  const [reloadCount, setReloadCount] = useState(0);

  useEffect(() => {
    let isCurrent = true;
    listChangeLog(limit).then(
      (entries) => {
        if (isCurrent) setState({ entries, status: "success", error: undefined });
      },
      (error: unknown) => {
        if (isCurrent) setState((previous) => ({ entries: previous.entries, status: "error", error: toApiError(error) }));
      },
    );
    return () => {
      isCurrent = false;
    };
  }, [limit, reloadCount]);

  const reload = useCallback(() => setReloadCount((count) => count + 1), []);

  return { ...state, reload };
}
