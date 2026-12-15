import type { CalendarEvent } from "@calendar/shared";
import { describe, expect, it } from "vitest";
import { eventKey, groupByDay } from "./groupByDay";

/** Builds a timed event from local date-times so the tests hold in any time zone. */
function makeEvent(id: number, start: Date, end: Date | null, title = `Event ${id}`): CalendarEvent {
  return {
    id,
    title,
    start: start.toISOString(),
    end: end?.toISOString() ?? null,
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

/** An all-day event over March days, ending at 23:59 of the last one as the form stores it. */
function makeAllDay(id: number, firstDay: number, lastDay: number): CalendarEvent {
  return { ...makeEvent(id, new Date(2030, 2, firstDay), new Date(2030, 2, lastDay, 23, 59)), allDay: true };
}

function daysOf(event: CalendarEvent): [string, number, number][] {
  return [...groupByDay([event])].map(([key, [item]]) => [key, item.day, item.days]);
}

describe("groupByDay", () => {
  it("returns no groups for an empty list", () => {
    expect(groupByDay([]).size).toBe(0);
  });

  it("lists an all-day event on every day it covers, counted from 1", () => {
    expect(daysOf(makeAllDay(1, 21, 23))).toEqual([
      ["2030-03-21", 1, 3],
      ["2030-03-22", 2, 3],
      ["2030-03-23", 3, 3],
    ]);
  });

  it("runs on into the next month", () => {
    expect(daysOf(makeAllDay(1, 31, 32)).map(([key]) => key)).toEqual(["2030-03-31", "2030-04-01"]);
  });

  it("counts an all-day end at local midnight to the day before", () => {
    const event = { ...makeAllDay(1, 4, 4), end: new Date(2030, 2, 6).toISOString() };

    expect(daysOf(event)).toEqual([
      ["2030-03-04", 1, 2],
      ["2030-03-05", 2, 2],
    ]);
  });

  it("lists an all-day event without an end on its start day", () => {
    const event = { ...makeAllDay(1, 4, 4), end: null };

    expect(daysOf(event)).toEqual([["2030-03-04", 1, 1]]);
  });

  it("lists a timed event that ends on a later day on its start day only", () => {
    const event = makeEvent(1, new Date(2030, 2, 4, 22, 0), new Date(2030, 2, 6, 2, 0));

    expect(daysOf(event)).toEqual([["2030-03-04", 1, 1]]);
  });

  it("keeps an event at 23:30 on its own local day", () => {
    const night = makeEvent(1, new Date(2030, 2, 4, 23, 30), null);
    const morning = makeEvent(2, new Date(2030, 2, 5, 0, 15), null);

    const groups = groupByDay([night, morning]);

    expect(groups.get("2030-03-04")?.map((item) => item.event.id)).toEqual([1]);
    expect(groups.get("2030-03-05")?.map((item) => item.event.id)).toEqual([2]);
  });

  it("orders multi-day events first, then all-day, then timed by start, with ties by id", () => {
    const events = [
      makeEvent(1, new Date(2030, 2, 5, 15, 0), null),
      makeEvent(6, new Date(2030, 2, 5, 9, 0), null),
      makeEvent(2, new Date(2030, 2, 5, 9, 0), null),
      makeAllDay(3, 5, 5),
      makeAllDay(4, 5, 6),
      makeAllDay(5, 4, 5),
    ];

    const day = groupByDay(events).get("2030-03-05");

    expect(day?.map((item) => item.event.id)).toEqual([5, 4, 3, 2, 6, 1]);
  });
});

describe("eventKey", () => {
  it("is the id, or the id and the occurrence date for an occurrence of a series", () => {
    const one = makeEvent(7, new Date(2030, 2, 4, 9), null);
    expect(eventKey(one)).toBe("7");
    expect(eventKey({ ...one, occurrenceDate: "2030-03-04" })).toBe("7@2030-03-04");
  });
});

describe("groupByDay with a series", () => {
  it("keeps two occurrences of one series apart, earlier date first, on their own days", () => {
    const first = { ...makeEvent(7, new Date(2030, 2, 4, 9), null), occurrenceDate: "2030-03-04" };
    const second = { ...makeEvent(7, new Date(2030, 2, 4, 9), null), occurrenceDate: "2030-03-03" };
    const groups = groupByDay([first, second]);
    expect(groups.get("2030-03-04")?.map((item) => item.event.occurrenceDate)).toEqual(["2030-03-03", "2030-03-04"]);
  });
});
