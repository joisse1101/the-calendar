const MINUTE_MS = 60_000;
const HOUR_MS = 60 * MINUTE_MS;
const DAY_MS = 24 * HOUR_MS;
/** A weekday alone names one day only this far back; seven days ago would repeat today's. */
const WEEKDAY_REACH_DAYS = 6;

const WEEKDAY = new Intl.DateTimeFormat("en-US", { weekday: "short" });
const MONTH = new Intl.DateTimeFormat("en-US", { month: "short" });

function startOfDay(date: Date): number {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
}

function clockTime(date: Date): string {
  return [date.getHours(), date.getMinutes()].map((part) => String(part).padStart(2, "0")).join(":");
}

/** When a device was last seen, at `now`: "Just now", "5 min ago", "2 h ago", "Yesterday", "3 days ago" or "4 Dec". */
export function formatLastSeen(iso: string | null, now: Date = new Date()): string {
  if (iso === null) return "Never";
  const at = new Date(iso);
  const age = now.getTime() - at.getTime();
  if (age < MINUTE_MS) return "Just now";
  if (age < HOUR_MS) return `${Math.floor(age / MINUTE_MS)} min ago`;
  const daysAgo = Math.round((startOfDay(now) - startOfDay(at)) / DAY_MS);
  if (daysAgo === 0) return `${Math.floor(age / HOUR_MS)} h ago`;
  if (daysAgo === 1) return "Yesterday";
  if (daysAgo <= WEEKDAY_REACH_DAYS) return `${daysAgo} days ago`;
  return `${at.getDate()} ${MONTH.format(at)}`;
}

/** When a change happened, as seen at `now`:"Just now", "10 min ago", "Yesterday, 16:42", "Mon, 08:20" or "4 Dec, 08:20". */
export function formatChangeTime(iso: string, now: Date = new Date()): string {
  const at = new Date(iso);
  const age = now.getTime() - at.getTime();
  if (age < MINUTE_MS) return "Just now";
  if (age < HOUR_MS) return `${Math.floor(age / MINUTE_MS)} min ago`;
  // Rounded, because a day that changes the clocks is not exactly 24 hours long.
  const daysAgo = Math.round((startOfDay(now) - startOfDay(at)) / DAY_MS);
  if (daysAgo === 0) return `${Math.floor(age / HOUR_MS)} h ago`;
  if (daysAgo === 1) return `Yesterday, ${clockTime(at)}`;
  if (daysAgo <= WEEKDAY_REACH_DAYS) return `${WEEKDAY.format(at)}, ${clockTime(at)}`;
  return `${at.getDate()} ${MONTH.format(at)}, ${clockTime(at)}`;
}
