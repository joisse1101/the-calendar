import type { CalendarEvent, SeriesScope, SeriesTarget } from "@calendar/shared";

/**
 * Which part of a series a save or a delete of the opened event is for: `scope` (its own occurrence
 * only unless the person chose more) and the occurrence's date. Nothing for a one-off.
 */
export function seriesTargetOf({ repeat, occurrenceDate }: CalendarEvent, scope: SeriesScope = "one"): SeriesTarget {
  if (repeat === null || occurrenceDate === null) return {};
  return { scope, occurrenceDate };
}
