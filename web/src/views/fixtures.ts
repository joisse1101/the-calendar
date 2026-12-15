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
    version: 1,
    createdAt: "2030-01-01T00:00:00.000Z",
    updatedAt: "2030-01-01T00:00:00.000Z",
  };
}
