import type { AdminOverview } from "@calendar/shared";
import { useCallback, useEffect, useState } from "react";
import { getAdminOverview } from "../api/client";
import { ApiError, NETWORK_FAILURE_STATUS } from "../api/errors";
import { useSession } from "../session/SessionContext";

export interface UseAdminOverview {
  /** Undefined until the first answer; kept while a later read is waiting or has failed. */
  overview: AdminOverview | undefined;
  /** Set when the latest read failed. */
  error: ApiError | undefined;
  reload: () => void;
}

interface State {
  overview: AdminOverview | undefined;
  error: ApiError | undefined;
}

function toApiError(error: unknown): ApiError {
  if (error instanceof ApiError) return error;
  const message = error instanceof Error ? error.message : "Unexpected error";
  return new ApiError(NETWORK_FAILURE_STATUS, "unknown", message);
}

/**
 * Reads the admin overview, and again on every `reload`. Each read asks for the session too, so
 * badge colours, which follow the session's list of names, keep up with the names shown.
 */
export function useAdminOverview(): UseAdminOverview {
  const { refresh } = useSession();
  const [state, setState] = useState<State>({ overview: undefined, error: undefined });
  const [reloadCount, setReloadCount] = useState(0);

  useEffect(() => {
    let isCurrent = true;
    refresh();
    getAdminOverview().then(
      (overview) => {
        if (isCurrent) setState({ overview, error: undefined });
      },
      (error: unknown) => {
        if (isCurrent) setState((previous) => ({ overview: previous.overview, error: toApiError(error) }));
      },
    );
    return () => {
      isCurrent = false;
    };
  }, [refresh, reloadCount]);

  const reload = useCallback(() => setReloadCount((count) => count + 1), []);

  return { ...state, reload };
}
