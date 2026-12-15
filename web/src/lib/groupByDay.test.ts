import type { CalendarEvent } from "@calendar/shared";
import { describe, expect, it } from "vitest";
import { groupByDay } from "./groupByDay";

/** Builds an event from local date-times so the tests hold in any time zone. */
function makeEvent(id: number, start: Date, end: Date, title = `Event ${id}`): CalendarEvent {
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

describe("groupByDay", () => {
  it("returns no groups for an empty list", () => {
    expect(groupByDay([]).size).toBe(0);
  });

  it("puts several events of one day in one group ordered by start", () => {
    const late = makeEvent(1, new Date(2030, 2, 4, 15, 0), new Date(2030, 2, 4, 16, 0));
    const early = makeEvent(2, new Date(2030, 2, 4, 9, 0), new Date(2030, 2, 4, 10, 0));

    const groups = groupByDay([late, early]);

    expect([...groups.keys()]).toEqual(["2030-03-04"]);
    expect(groups.get("2030-03-04")?.map((e) => e.id)).toEqual([2, 1]);
  });

  it("keeps an event at 23:30 on its own local day", () => {
    const night = makeEvent(1, new Date(2030, 2, 4, 23, 30), new Date(2030, 2, 4, 23, 59));
    const morning = makeEvent(2, new Date(2030, 2, 5, 0, 15), new Date(2030, 2, 5, 1, 0));

    const groups = groupByDay([night, morning]);

    expect(groups.get("2030-03-04")?.map((e) => e.id)).toEqual([1]);
    expect(groups.get("2030-03-05")?.map((e) => e.id)).toEqual([2]);
  });

  it("does not add the next day when an event ends exactly at midnight", () => {
    const event = makeEvent(1, new Date(2030, 2, 4, 22, 0), new Date(2030, 2, 5, 0, 0));

    expect([...groupByDay([event]).keys()]).toEqual(["2030-03-04"]);
  });

  it("lists an event without an end under its start day only", () => {
    const event = { ...makeEvent(1, new Date(2030, 2, 4, 22, 0), new Date(2030, 2, 4, 23, 0)), end: null };

    expect([...groupByDay([event]).keys()]).toEqual(["2030-03-04"]);
  });

  it("lists an event that crosses midnight under both days", () => {
    const event = makeEvent(1, new Date(2030, 2, 4, 22, 0), new Date(2030, 2, 5, 2, 0));

    expect([...groupByDay([event]).keys()]).toEqual(["2030-03-04", "2030-03-05"]);
  });
});
