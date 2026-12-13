import { ApiError } from "../api/errors";

export const RATE_LIMITED_TEXT = "Too many requests. Try again shortly.";

/** The text for a failed admin action the design draws no message for; `action` completes "Couldn't ...". */
export function failureText(error: unknown, action: string): string {
  if (error instanceof ApiError && error.code === "rate_limited") return RATE_LIMITED_TEXT;
  return `Couldn't ${action}. Check your connection and try again.`;
}
