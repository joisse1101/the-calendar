import type { CalendarEvent, ErrorCode } from "@calendar/shared";

/** Status of a request that never got an HTTP answer (network down, request aborted). */
export const NETWORK_FAILURE_STATUS = 0;

export type ApiErrorCode = ErrorCode | "network" | "unknown";

/** Thrown by the API client for every failed request. `status` is the HTTP status. */
export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: ApiErrorCode,
    message: string,
    /** The server's current copy of the event; present on a 409. */
    readonly current?: CalendarEvent,
  ) {
    super(message);
    this.name = "ApiError";
  }

  get isConflict(): boolean {
    return this.status === 409;
  }

  get isRateLimited(): boolean {
    return this.status === 429;
  }

  get isNetworkFailure(): boolean {
    return this.status === NETWORK_FAILURE_STATUS;
  }
}
