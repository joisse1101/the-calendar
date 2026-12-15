import type { CalendarEvent } from "@calendar/shared";

/** Local date as `YYYY-MM-DD`; the key of each group. */
export function toDayKey(date: Date): string {
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${date.getFullYear()}-${month}-${day}`;
}

function startOfNextDay(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() + 1);
}

/**
 * Local days an event touches. An event that ends exactly at local midnight does not
 * touch the day that starts there. No end, or an end before the start, counts as the start day.
 */
function dayKeysOf(event: CalendarEvent): string[] {
  const start = new Date(event.start);
  const end = event.end === null ? start : new Date(event.end);
  const lastInstant = end > start ? new Date(end.getTime() - 1) : start;
  const keys: string[] = [];
  let day = new Date(start.getFullYear(), start.getMonth(), start.getDate());
  while (day <= lastInstant) {
    keys.push(toDayKey(day));
    day = startOfNextDay(day);
  }
  return keys;
}

/**
 * Groups events by local day, each list ordered by start time then id.
 * An event spanning several days appears under each of them.
 */
export function groupByDay(events: readonly CalendarEvent[]): Map<string, CalendarEvent[]> {
  const groups = new Map<string, CalendarEvent[]>();
  const ordered = [...events].sort(
    (a, b) => Date.parse(a.start) - Date.parse(b.start) || a.id - b.id,
  );
  for (const event of ordered) {
    for (const key of dayKeysOf(event)) {
      groups.set(key, [...(groups.get(key) ?? []), event]);
    }
  }
  return groups;
}
