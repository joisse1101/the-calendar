import type { CalendarEvent, SeriesTarget } from "@calendar/shared";

/**
 * Which part of a series a save or a delete of the opened event is for: its own occurrence only.
 * Nothing for a one-off.
 */
export function seriesTargetOf({ repeat, occurrenceDate }: CalendarEvent): SeriesTarget {
  if (repeat === null || occurrenceDate === null) return {};
  return { scope: "one", occurrenceDate };
}
