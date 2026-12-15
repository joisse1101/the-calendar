import type { CalendarEvent, RepeatRule } from "@calendar/shared";
import { describe, expect, it } from "vitest";
import { groupByDay } from "./groupByDay";
import { inLanes, monthRun, weekLanes, weekRun } from "./lanes";

const MONDAY = new Date(2030, 2, 25);

/** An all-day event; March days past 31 run on into April. */
function allDay(id: number, firstDay: number, lastDay = firstDay): CalendarEvent {
  return {
    id,
    title: `Event ${id}`,
    start: new Date(2030, 2, firstDay).toISOString(),
    end: new Date(2030, 2, lastDay, 23, 59).toISOString(),
    allDay: true,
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

function segmentsOf(events: CalendarEvent[], monday = MONDAY) {
  return weekLanes(groupByDay(events), monday).map(({ item, lane, column, span }) => [item.event.id, lane, column, span]);
}

function rowsOf(events: CalendarEvent[], key: string) {
  const byDay = groupByDay(events);
  return inLanes(byDay.get(key) ?? [], weekLanes(byDay, MONDAY)).map((item) => item?.event.id ?? null);
}

describe("weekLanes", () => {
  it("gives overlapping runs a lane each and reuses a lane once it is free", () => {
    const events = [allDay(1, 25, 26), allDay(2, 26, 28), allDay(3, 27, 28)];

    expect(segmentsOf(events)).toEqual([
      [1, 0, 0, 2],
      [2, 1, 1, 3],
      [3, 0, 2, 2],
    ]);
  });

  it("gives a single-day event no lane", () => {
    expect(segmentsOf([allDay(1, 25)])).toEqual([]);
  });

  it("cuts a run at the end of the week and starts it again on Monday", () => {
    const event = [allDay(1, 30, 33)];

    expect(segmentsOf(event)).toEqual([[1, 0, 5, 2]]);
    expect(segmentsOf(event, new Date(2030, 3, 1))).toEqual([[1, 0, 0, 2]]);
  });

  it("keeps a run over a month boundary in one segment", () => {
    expect(segmentsOf([allDay(1, 30, 32)], MONDAY)).toEqual([[1, 0, 5, 2]]);
    expect(segmentsOf([allDay(1, 31, 33)], new Date(2030, 3, 1))).toEqual([[1, 0, 0, 2]]);
  });
});

describe("inLanes", () => {
  const events = [allDay(1, 25, 26), allDay(2, 26, 27), allDay(3, 27)];

  it("leaves a gap where an earlier day of the week uses the lane", () => {
    expect(rowsOf(events, "2030-03-27")).toEqual([null, 2, 3]);
  });

  it("puts the other events after the lanes", () => {
    expect(rowsOf(events, "2030-03-26")).toEqual([1, 2]);
  });

  it("adds no gap to a day that no run crosses", () => {
    expect(rowsOf([allDay(1, 25, 26), allDay(2, 28)], "2030-03-28")).toEqual([2]);
  });
});

describe("runs", () => {
  const item = (day: number, days: number) => ({ event: allDay(1, 25), day, days });

  it("joins a week chip to the days beside it, within the week only", () => {
    expect(weekRun(item(2, 3), 1)).toMatchObject({ fromPrevious: true, toNext: true });
    expect(weekRun(item(2, 3), 0)).toMatchObject({ fromPrevious: false, toNext: true });
    expect(weekRun(item(2, 3), 6)).toMatchObject({ fromPrevious: true, toNext: false });
  });

  it("draws the first month chip of a run over its days and covers the others", () => {
    expect(monthRun(item(1, 3), 2)).toEqual({ isCovered: false, span: 3, fromPrevious: false, toNext: false });
    expect(monthRun(item(2, 3), 3)).toMatchObject({ isCovered: true, span: 1 });
  });

  it("starts the bar again on Monday and marks that it carries on across the week", () => {
    expect(monthRun(item(1, 4), 5)).toEqual({ isCovered: false, span: 2, fromPrevious: false, toNext: true });
    expect(monthRun(item(3, 4), 0)).toEqual({ isCovered: false, span: 2, fromPrevious: true, toNext: false });
  });

  it("leaves a single day alone", () => {
    expect(monthRun(item(1, 1), 2)).toEqual({ isCovered: false, span: 1, fromPrevious: false, toNext: false });
  });
});

describe("weekLanes with a repeating multi-day event", () => {
  it("places two occurrences of one series in a week as two segments with a lane each", () => {
    const rule: RepeatRule = { freq: "day", every: 1, days: [], monthBy: "date", ends: "never" };
    const first = { ...allDay(1, 25, 26), repeat: rule, occurrenceDate: "2030-03-25" };
    const second = { ...allDay(1, 27, 28), repeat: rule, occurrenceDate: "2030-03-27" };
    const byDay = groupByDay([first, second]);

    const segments = weekLanes(byDay, MONDAY);

    expect(segments.map(({ item, lane, column, span }) => [item.event.occurrenceDate, lane, column, span])).toEqual([
      ["2030-03-25", 0, 0, 2],
      ["2030-03-27", 0, 2, 2],
    ]);
    const wednesday = inLanes(byDay.get("2030-03-27") ?? [], segments);
    expect(wednesday.map((entry) => entry?.event.occurrenceDate)).toEqual(["2030-03-27"]);
  });
});
