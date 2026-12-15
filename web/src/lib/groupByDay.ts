import type { CalendarEvent } from "@calendar/shared";
import { addDays, daysBetween, startOfDay } from "./calendarDates";

/** Local date as `YYYY-MM-DD`; the key of each group. */
export function toDayKey(date: Date): string {
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${date.getFullYear()}-${month}-${day}`;
}

/** The key of an event or occurrence: `id@occurrenceDate` for an occurrence of a series, else `id`. */
export function eventKey(event: Pick<CalendarEvent, "id" | "occurrenceDate">): string {
  return event.occurrenceDate ? `${event.id}@${event.occurrenceDate}` : String(event.id);
}

/** One event on one of the days it covers. */
export interface DayItem {
  event: CalendarEvent;
  /** Which of the event's days this is, counted from 1. */
  day: number;
  /** How many days the event covers. */
  days: number;
}

/** How many days the range reaches past its first one; an end at local midnight belongs to the day before. */
export function daySpan(startIso: string, endIso: string): number {
  const start = new Date(startIso);
  const end = new Date(endIso);
  const isMidnightEnd = end > start && end.getHours() === 0 && end.getMinutes() === 0;
  return Math.max(0, daysBetween(start, isMidnightEnd ? addDays(end, -1) : end));
}

/** An all-day event covers its start day to its end day; a timed event its start day only. */
function daysCovered(event: CalendarEvent): number {
  return event.allDay && event.end !== null ? daySpan(event.start, event.end) + 1 : 1;
}

/** Multi-day first, then all-day, then timed. */
function rank(event: CalendarEvent, days: number): number {
  if (days > 1) return 0;
  return event.allDay ? 1 : 2;
}

/**
 * Groups events by local day. Each list has the multi-day events first, then the all-day ones,
 * then the timed ones, each kind ordered by start time then id.
 */
export function groupByDay(events: readonly CalendarEvent[]): Map<string, DayItem[]> {
  const ordered = events
    .map((event) => ({ event, days: daysCovered(event) }))
    .sort(
      (a, b) =>
        rank(a.event, a.days) - rank(b.event, b.days) ||
        Date.parse(a.event.start) - Date.parse(b.event.start) ||
        a.event.id - b.event.id ||
        (a.event.occurrenceDate ?? "").localeCompare(b.event.occurrenceDate ?? ""),
    );
  const groups = new Map<string, DayItem[]>();
  for (const { event, days } of ordered) {
    const first = startOfDay(new Date(event.start));
    for (let day = 1; day <= days; day += 1) {
      const key = toDayKey(addDays(first, day - 1));
      groups.set(key, [...(groups.get(key) ?? []), { event, day, days }]);
    }
  }
  return groups;
}
