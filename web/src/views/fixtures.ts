import type { CalendarEvent } from "@calendar/shared";

let nextId = 1;

/** A mock event on a local day, from hour `h` for one hour, with no stored time zone. */
export function mockEvent(title: string, day: Date, h: number): CalendarEvent {
  const start = new Date(day.getFullYear(), day.getMonth(), day.getDate(), h);
  const end = new Date(day.getFullYear(), day.getMonth(), day.getDate(), h + 1);
  const id = nextId++;
  return {
    id,
    title,
    start: start.toISOString(),
    end: end.toISOString(),
    allDay: false,
    timeZone: null,
    people: [],
    repeat: null,
    occurrenceDate: null,
    updatedBy: null,
    version: 1,
    createdAt: "2030-01-01T00:00:00.000Z",
    updatedAt: "2030-01-01T00:00:00.000Z",
  };
}

/** A mock all-day event from one local day to the last, ending at 23:59 as the form stores it. */
export function mockAllDay(title: string, firstDay: Date, lastDay: Date = firstDay): CalendarEvent {
  const end = new Date(lastDay.getFullYear(), lastDay.getMonth(), lastDay.getDate(), 23, 59);
  return { ...mockEvent(title, firstDay, 0), end: end.toISOString(), allDay: true };
}
