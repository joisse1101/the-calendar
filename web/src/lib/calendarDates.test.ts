import type { CalendarEvent } from "@calendar/shared";
import { describe, expect, it } from "vitest";
import { formatTimeText, formatWeekChipTime } from "./calendarDates";

const START = new Date(2030, 2, 4, 10, 0);

/** An item from local date-times so the tests hold in any time zone. */
function makeItem(end: Date | null, { allDay = false, day = 1, days = 1 } = {}) {
  const event: CalendarEvent = {
    id: 1,
    title: "Market day",
    start: START.toISOString(),
    end: end?.toISOString() ?? null,
    allDay,
    timeZone: null,
    people: [],
    repeat: null,
    occurrenceDate: null,
    updatedBy: null,
    version: 1,
    createdAt: "2030-01-01T00:00:00.000Z",
    updatedAt: "2030-01-01T00:00:00.000Z",
  };
  return { event, day, days };
}

describe("event time text", () => {
  it.each([
    ["an end on the same day", makeItem(new Date(2030, 2, 4, 11, 0)), "10:00 to 11:00", "10:00–11:00"],
    ["no end", makeItem(null), "10:00", "10:00"],
    ["an end on a later day", makeItem(new Date(2030, 2, 5, 11, 0)), "10:00", "10:00"],
    ["an end equal to the start", makeItem(START), "10:00", "10:00"],
    ["all day", makeItem(null, { allDay: true }), "All day", "All day"],
    ["a day of a run", makeItem(null, { allDay: true, day: 2, days: 3 }), "All day, day 2 of 3", "Day 2 of 3"],
  ])("reads %s", (_name, item, text, weekChip) => {
    expect(formatTimeText(item)).toBe(text);
    expect(formatWeekChipTime(item)).toBe(weekChip);
  });
});
