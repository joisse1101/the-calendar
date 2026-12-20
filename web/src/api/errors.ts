import type { CalendarEvent, Colour, ErrorCode } from "@calendar/shared";

/** Status of a request that never got an HTTP answer (network down, request aborted). */
export const NETWORK_FAILURE_STATUS = 0;

/** A proxy or gateway in front of the server answers these when it cannot reach it. */
const GATEWAY_FAILURE_STATUSES: readonly number[] = [502, 503, 504];

export type ApiErrorCode = ErrorCode | "network" | "unknown";

/** Thrown by the API client for every failed request. `status` is the HTTP status. */
export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: ApiErrorCode,
    message: string,
    /** The server's current copy of the event; present on a 409. */
    readonly current?: CalendarEvent,
    /** The `Retry-After` header in seconds; sent with a 429. */
    readonly retryAfter?: number,
    /** The colours other names hold; present on a 409 `colour_taken`. */
    readonly takenColours?: readonly Colour[],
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

  /** True when the camera feed is set up but its folder cannot be read (503 `feed_unreadable`). */
  get isFeedUnreadable(): boolean {
    return this.code === "feed_unreadable";
  }

  /** True when the server could not be reached: no answer at all, or a gateway reply without the API's error body. */
  get isNetworkFailure(): boolean {
    if (this.status === NETWORK_FAILURE_STATUS) return true;
    return this.code === "unknown" && GATEWAY_FAILURE_STATUSES.includes(this.status);
  }
}
