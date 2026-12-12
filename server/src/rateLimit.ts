import type { ErrorBody } from "@calendar/shared";
import type { Context, MiddlewareHandler } from "hono";

export const DEFAULT_RATE_LIMIT = 120;
export const DEFAULT_RATE_WINDOW_MS = 60_000;
const UNKNOWN_IP = "unknown";

export interface RateLimitOptions {
  /** Requests allowed per address in one window. */
  limit?: number;
  windowMs?: number;
  /** Returns the current time in milliseconds; tests inject a fake. */
  now?: () => number;
  /** Trust the first X-Forwarded-For address. Off unless a proxy you control sets it. */
  trustedProxy?: boolean;
  /** Overrides how the client address is found; tests use it because app.request() has no socket. */
  getIp?: (c: Context) => string | undefined;
}

interface Window {
  count: number;
  resetAt: number;
}

function socketAddress(c: Context): string | undefined {
  const env = c.env as { incoming?: { socket?: { remoteAddress?: string } } } | undefined;
  return env?.incoming?.socket?.remoteAddress;
}

export function createRateLimit(options: RateLimitOptions = {}): MiddlewareHandler {
  const limit = options.limit ?? DEFAULT_RATE_LIMIT;
  const windowMs = options.windowMs ?? DEFAULT_RATE_WINDOW_MS;
  const now = options.now ?? Date.now;
  const trustedProxy = options.trustedProxy ?? false;
  const getIp = options.getIp ?? socketAddress;
  const windows = new Map<string, Window>();

  function clientIp(c: Context): string {
    if (trustedProxy) {
      const forwarded = c.req.header("x-forwarded-for")?.split(",")[0]?.trim();
      if (forwarded) {
        return forwarded;
      }
    }
    return getIp(c) ?? UNKNOWN_IP;
  }

  function dropExpired(time: number): void {
    for (const [ip, window] of windows) {
      if (window.resetAt <= time) {
        windows.delete(ip);
      }
    }
  }

  return async (c, next) => {
    const time = now();
    dropExpired(time);
    const ip = clientIp(c);
    const window = windows.get(ip) ?? { count: 0, resetAt: time + windowMs };
    windows.set(ip, window);

    if (window.count >= limit) {
      const retryAfter = Math.max(1, Math.ceil((window.resetAt - time) / 1000));
      const body: ErrorBody = {
        error: { code: "rate_limited", message: "Too many requests, try again later" },
      };
      c.header("Retry-After", String(retryAfter));
      return c.json(body, 429);
    }
    window.count += 1;
    await next();
  };
}
