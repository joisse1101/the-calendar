import { describe, expect, it } from "vitest";
import { normalisePeople } from "./index.js";
import { occurrencesInRange, occurrenceTimes, seriesDates, toInstant, toLocal, type RepeatRule } from "./repeat.js";
import {
  planDelete,
  planUpdate,
  type EventRecord,
  type SeriesRecord,
  type SeriesScope,
  type SeriesUpdate,
} from "./seriesWrites.js";

const HOUR = 3_600_000;

function rule(parts: Partial<RepeatRule> = {}): RepeatRule {
  return { freq: "week", every: 1, days: [], monthBy: "date", ends: "never", ...parts };
}

/** Saturdays. */
const saturdays = (parts: Partial<RepeatRule> = {}): RepeatRule => rule({ days: [5], ...parts });

/** A stored series of an hour from `date` at `time`. */
function series(
  repeat: RepeatRule,
  date: string,
  { time = 10 * HOUR, timeZone = "UTC", removed = [] as string[], people = [] as number[] } = {},
): SeriesRecord {
  return {
    title: "Pottery",
    start: toInstant(date, time, timeZone),
    end: toInstant(date, time + HOUR, timeZone),
    allDay: false,
    timeZone,
    localStart: time,
    localEnd: time + HOUR,
    people,
    repeat,
    removed,
  };
}

/** The body the form sends for the occurrence on `date`, unchanged but for `changes`. */
function update(
  stored: SeriesRecord,
  scope: SeriesScope,
  date: string,
  changes: Partial<SeriesUpdate> = {},
): SeriesUpdate {
  const { title, allDay, timeZone, people, repeat } = stored;
  const times = occurrenceTimes(stored, date);
  const sent = scope === "one" ? null : repeat;
  return { title, ...times, allDay, timeZone, people, repeat: sent, scope, occurrenceDate: date, ...changes };
}

/** New start and end for a body: an hour from `date` at `time`. */
function at(date: string, time = 10 * HOUR, timeZone = "UTC"): { start: string; end: string } {
  return { start: toInstant(date, time, timeZone), end: toInstant(date, time + HOUR, timeZone) };
}

function planned(stored: SeriesRecord, body: SeriesUpdate) {
  const plan = planUpdate(stored, body);
  if (!plan.ok) throw new Error(`${plan.field}: ${plan.reason}`);
  return plan;
}

/** The first `howMany` dates an event shows. */
function shownDates(event: EventRecord | null, howMany = 10): string[] {
  if (event === null) return [];
  const anchorDate = toLocal(event.start, event.timeZone).date;
  if (event.repeat === null) return [anchorDate];
  const dates: string[] = [];
  for (const date of seriesDates(event.repeat, anchorDate)) {
    if (dates.length === howMany) break;
    if (!event.removed.includes(date)) dates.push(date);
  }
  return dates;
}

/** The local start and end, in hours, that a series shows on the dates from `from` to `to`. */
function shownHours(event: EventRecord | null, from: string, to: string): [number, number][] {
  if (event === null || event.repeat === null || event.localStart === null) return [];
  const { repeat, localStart, timeZone } = event;
  const range = [`${from}T00:00:00.000Z`, `${to}T23:59:59.000Z`] as const;
  const occurrences = occurrencesInRange({ ...event, repeat, localStart }, ...range);
  const hours = (instant: string): number => toLocal(instant, timeZone).time / HOUR;
  return occurrences.map(({ start, end }) => [hours(start), hours(end ?? start)]);
}

function shownTimes(event: EventRecord | null, from: string, to: string): number[] {
  return shownHours(event, from, to).map(([start]) => start);
}

describe("changing one event of a series", () => {
  it("takes the date out and adds the change as a separate event", () => {
    const stored = series(saturdays(), "2026-12-05");

    const plan = planned(stored, update(stored, "one", "2026-12-12", { title: "Glazing" }));

    expect(shownDates(plan.series, 3)).toEqual(["2026-12-05", "2026-12-19", "2026-12-26"]);
    expect(plan.series).toMatchObject({ title: "Pottery", removed: ["2026-12-12"] });
    expect(plan.added).toMatchObject({ title: "Glazing", repeat: null, removed: [] });
    expect(shownDates(plan.added)).toEqual(["2026-12-12"]);
    expect(plan.isSeriesEdited).toBe(false);
  });

  it("keeps a name disabled since on the separate event", () => {
    const stored = series(saturdays(), "2026-12-05", { people: [2] });
    const names = [{ id: 1, isDisabled: false }, { id: 2, isDisabled: true }];

    const plan = planned(stored, update(stored, "one", "2026-12-12", { title: "Glazing" }));

    expect(normalisePeople(plan.added?.people ?? [], stored.people, names)).toEqual({ ok: true, people: [2] });
  });

  it("deletes a series left with no date", () => {
    const stored = series(saturdays({ ends: "count", count: 2 }), "2026-12-05", { removed: ["2026-12-05"] });

    const plan = planned(stored, update(stored, "one", "2026-12-12"));

    expect(plan.series).toBeNull();
    expect(shownDates(plan.added)).toEqual(["2026-12-12"]);
  });
});

describe("changing this and following events", () => {
  it("renames the third of six occurrences and the three after it", () => {
    const stored = series(saturdays({ ends: "count", count: 6 }), "2026-12-05");

    const plan = planned(stored, update(stored, "following", "2026-12-19", { title: "Glazing" }));

    expect(plan.series).toMatchObject({ title: "Pottery", repeat: { ends: "date", until: "2026-12-18" } });
    expect(plan.series?.repeat).not.toHaveProperty("count");
    expect(shownDates(plan.series)).toEqual(["2026-12-05", "2026-12-12"]);
    expect(plan.added).toMatchObject({ title: "Glazing", repeat: { ends: "count", count: 4 } });
    expect(shownDates(plan.added)).toEqual(["2026-12-19", "2026-12-26", "2027-01-02", "2027-01-09"]);
    expect(plan.isSeriesEdited).toBe(false);
  });

  it("keeps a count the person changed", () => {
    const stored = series(saturdays({ ends: "count", count: 6 }), "2026-12-05");
    const repeat = saturdays({ ends: "count", count: 3 });

    const plan = planned(stored, update(stored, "following", "2026-12-19", { repeat }));

    expect(shownDates(plan.added)).toEqual(["2026-12-19", "2026-12-26", "2027-01-02"]);
  });

  it("repeats on the new weekday when moved a day later", () => {
    const stored = series(saturdays(), "2026-12-05");

    const plan = planned(stored, update(stored, "following", "2026-12-19", at("2026-12-20")));

    expect(plan.added?.repeat?.days).toEqual([6]);
    expect(shownDates(plan.added, 2)).toEqual(["2026-12-20", "2026-12-27"]);
    expect(shownDates(plan.series)).toEqual(["2026-12-05", "2026-12-12"]);
  });

  it("does not rotate weekly days the person changed", () => {
    const stored = series(saturdays(), "2026-12-05");
    const changes = { ...at("2026-12-20"), repeat: rule({ days: [0] }) };

    const plan = planned(stored, update(stored, "following", "2026-12-19", changes));

    expect(plan.added?.repeat?.days).toEqual([0]);
  });

  it.each([
    ["gives the new series the later removed dates when not moved", "2026-12-19", ["2027-01-02"]],
    ["drops the later removed dates when moved", "2026-12-20", []],
  ])("%s", (_case, newDate, carried) => {
    const stored = series(saturdays(), "2026-12-05", { removed: ["2026-12-12", "2027-01-02"] });

    const plan = planned(stored, update(stored, "following", "2026-12-19", at(newDate)));

    expect(plan.series?.removed).toEqual(["2026-12-12"]);
    expect(plan.added?.removed).toEqual(carried);
  });

  it("makes a one-off of a change that stops repeating", () => {
    const stored = series(saturdays(), "2026-12-05", { removed: ["2027-01-02"] });

    const plan = planned(stored, update(stored, "following", "2026-12-19", { repeat: null }));

    expect(plan.added).toMatchObject({ repeat: null, removed: [] });
    expect(shownDates(plan.series)).toEqual(["2026-12-05", "2026-12-12"]);
  });

  it("deletes the old series when all its earlier dates were removed", () => {
    const stored = series(saturdays(), "2026-12-05", { removed: ["2026-12-05"] });

    const plan = planned(stored, update(stored, "following", "2026-12-12"));

    expect(plan.series).toBeNull();
    expect(shownDates(plan.added, 1)).toEqual(["2026-12-12"]);
  });

  it("acts as all from the first date", () => {
    const stored = series(saturdays(), "2026-12-05");

    const plan = planned(stored, update(stored, "following", "2026-12-05", { title: "Glazing" }));

    expect(plan).toMatchObject({ series: { title: "Glazing" }, isSeriesEdited: true, added: null });
  });

  it("ends the old series before a new start that is earlier than the opened date", () => {
    const stored = series(rule({ freq: "day" }), "2026-03-01");

    const plan = planned(stored, update(stored, "following", "2026-03-10", at("2026-03-08")));

    expect(plan.series?.repeat).toMatchObject({ ends: "date", until: "2026-03-07" });
    const old = shownDates(plan.series, 20);
    expect(old.at(-1)).toBe("2026-03-07");
    expect(shownDates(plan.added, 1)).toEqual(["2026-03-08"]);
  });

  it("deletes the old series when the new start is before its first date", () => {
    const stored = series(rule({ freq: "day" }), "2026-03-05");

    const plan = planned(stored, update(stored, "following", "2026-03-10", at("2026-03-02")));

    expect(plan.series).toBeNull();
  });

  it("keeps 01:30 on every other date when a shifted occurrence is renamed", () => {
    const stored = series(rule({ freq: "day" }), "2027-03-26", { time: 1.5 * HOUR, timeZone: "Europe/London" });

    const plan = planned(stored, update(stored, "following", "2027-03-28", { title: "Glazing" }));

    expect(shownTimes(plan.series, "2027-03-26", "2027-03-27")).toEqual([1.5, 1.5]);
    expect(shownTimes(plan.added, "2027-03-28", "2027-03-30")).toEqual([2.5, 1.5, 1.5]);
  });

  it("keeps the later ends at 01:30 when an occurrence with a shifted end is renamed", () => {
    const stored = series(rule({ freq: "day" }), "2027-03-26", { time: 0.5 * HOUR, timeZone: "Europe/London" });

    const plan = planned(stored, update(stored, "following", "2027-03-28", { title: "Glazing" }));

    // 00:30 on 31 March is still 30 March in UTC, so it is in the range too.
    expect(shownHours(plan.added, "2027-03-28", "2027-03-30")).toEqual([
      [0.5, 2.5],
      [0.5, 1.5],
      [0.5, 1.5],
      [0.5, 1.5],
    ]);
  });

  it("takes the local times from a body that changes them", () => {
    const stored = series(saturdays(), "2026-12-05");

    const plan = planned(stored, update(stored, "following", "2026-12-19", at("2026-12-19", 14 * HOUR)));

    expect(plan.added).toMatchObject({ localStart: 14 * HOUR, localEnd: 15 * HOUR });
    expect(plan.series).toMatchObject({ localStart: 10 * HOUR, localEnd: 11 * HOUR });
  });

  it("leaves a one-off without local times", () => {
    const stored = series(saturdays(), "2026-12-05");

    const single = planned(stored, update(stored, "one", "2026-12-19"));
    const stopped = planned(stored, update(stored, "following", "2026-12-19", { repeat: null }));

    expect(single.added).toMatchObject({ localStart: null, localEnd: null });
    expect(stopped.added).toMatchObject({ localStart: null, localEnd: null });
  });
});

describe("changing all events", () => {
  it("starts a Saturday series a day later and repeats it on Sundays", () => {
    const stored = series(saturdays(), "2026-12-05", { removed: ["2026-12-26"] });

    const plan = planned(stored, update(stored, "all", "2026-12-19", at("2026-12-20")));

    expect(plan.series).toMatchObject({ repeat: { days: [6] }, removed: [] });
    expect(shownDates(plan.series, 3)).toEqual(["2026-12-06", "2026-12-13", "2026-12-20"]);
    expect(plan.isSeriesEdited).toBe(true);
  });

  it("changes every time and keeps the removed dates", () => {
    const stored = series(saturdays(), "2026-12-05", { removed: ["2026-12-12"] });

    const plan = planned(stored, update(stored, "all", "2026-12-19", at("2026-12-19", 14 * HOUR)));

    expect(plan.series?.removed).toEqual(["2026-12-12"]);
    expect(shownDates(plan.series, 2)).toEqual(["2026-12-05", "2026-12-19"]);
    expect(shownTimes(plan.series, "2026-12-05", "2026-12-19")).toEqual([14, 14]);
  });

  it("keeps the series' time when a shifted occurrence's unchanged time moves the anchor", () => {
    const daily = rule({ freq: "day" });
    const stored = series(daily, "2027-03-26", { time: 1.5 * HOUR, timeZone: "Europe/London" });
    const repeat = rule({ days: [6] });

    const plan = planned(stored, update(stored, "all", "2027-03-28", { repeat }));

    expect(shownTimes(plan.series, "2027-04-04", "2027-04-04")).toEqual([1.5]);
  });

  it("repeats a last-Tuesday series on the last Wednesday", () => {
    const lastTuesdays = rule({ freq: "month", monthBy: "weekday", nth: 5 });
    const stored = series(lastTuesdays, "2026-12-29");
    const repeat = rule({ freq: "month", monthBy: "weekday" });

    const plan = planned(stored, update(stored, "all", "2027-01-26", { ...at("2027-01-27"), repeat }));

    expect(plan.series?.repeat?.nth).toBe(5);
    expect(shownDates(plan.series, 3)).toEqual(["2026-12-30", "2027-01-27", "2027-02-24"]);
  });

  it("shifts a monthly series by the months moved and steps on to a month with the day", () => {
    const stored = series(rule({ freq: "month" }), "2027-01-15");

    const plan = planned(stored, update(stored, "all", "2027-02-15", at("2027-03-31")));

    expect(shownDates(plan.series, 2)).toEqual(["2027-03-31", "2027-05-31"]);
  });

  it("shifts a yearly series by the years moved and steps on to a year with the day", () => {
    const stored = series(rule({ freq: "year" }), "2027-02-28");

    const plan = planned(stored, update(stored, "all", "2029-02-28", at("2028-02-29")));

    expect(shownDates(plan.series, 2)).toEqual(["2028-02-29", "2032-02-29"]);
  });

  it("refuses a rule that no year has a date for", () => {
    const stored = series(rule({ days: [1] }), "2027-03-02");
    const repeat = rule({ freq: "year", every: 100 });

    const plan = planUpdate(stored, update(stored, "all", "2028-02-29", { repeat }));

    expect(plan).toMatchObject({ ok: false, field: "repeat" });
  });

  it("makes a one-off on the anchor date moved as far as the occurrence", () => {
    const stored = series(saturdays(), "2026-12-05", { removed: ["2026-12-26"] });
    const changes = { ...at("2026-12-20"), repeat: null };

    const plan = planned(stored, update(stored, "all", "2026-12-19", changes));

    expect(plan.series).toMatchObject({ repeat: null, removed: [] });
    expect(shownDates(plan.series)).toEqual(["2026-12-06"]);
  });

  it("makes a one-off on the first date of the series when the stored start is not one", () => {
    // 5 January 2026 is a Monday; the series is on Wednesdays only, so its first date is 7 January.
    const stored = series(rule({ days: [2] }), "2026-01-05");

    const plan = planned(stored, update(stored, "all", "2026-01-14", { repeat: null }));

    expect(plan.series).toMatchObject({ repeat: null });
    expect(shownDates(plan.series)).toEqual(["2026-01-07"]);
  });

  it("deletes a series whose new rule leaves only removed dates", () => {
    const stored = series(saturdays(), "2026-12-05", { removed: ["2026-12-05"] });
    const repeat = saturdays({ ends: "count", count: 1 });

    const plan = planned(stored, update(stored, "all", "2026-12-12", { repeat }));

    expect(plan.series).toBeNull();
  });
});

describe("changing one time of a shifted occurrence", () => {
  /** Daily 01:30 to 02:30 in London; 28 March 2027 skips 01:00 to 02:00, so it shows 02:30 to 03:30. */
  const stored = series(rule({ freq: "day" }), "2027-03-26", { time: 1.5 * HOUR, timeZone: "Europe/London" });
  const occurrence = occurrenceTimes(stored, "2027-03-28");

  it.each([
    ["all", "end", toInstant("2027-03-28", 4 * HOUR, "Europe/London"), [1.5, 4]],
    ["following", "end", toInstant("2027-03-28", 4 * HOUR, "Europe/London"), [1.5, 4]],
    ["all", "start", toInstant("2027-03-28", 0.5 * HOUR, "Europe/London"), [0.5, 2.5]],
    ["following", "start", toInstant("2027-03-28", 0.5 * HOUR, "Europe/London"), [0.5, 2.5]],
  ] as const)("keeps the series' other time for %s events when only the %s changes", (scope, field, instant, hours) => {
    const changes = { ...occurrence, [field]: instant };

    const plan = planned(stored, update(stored, scope, "2027-03-28", changes));

    const changed = scope === "all" ? plan.series : plan.added;
    // 00:30 on 30 March is still 29 March in UTC, so only the first of the range is compared.
    expect(shownHours(changed, "2027-03-29", "2027-03-29")[0]).toEqual(hours);
  });
});

describe("refused changes", () => {
  const stored = series(saturdays(), "2026-12-05", { removed: ["2026-12-12"] });
  const body = update(stored, "all", "2026-12-19");

  it.each([
    ["without a scope", { scope: undefined }, "scope"],
    ["without an occurrence date", { occurrenceDate: undefined }, "occurrenceDate"],
    ["on a date the series does not give", { occurrenceDate: "2026-12-20" }, "occurrenceDate"],
    ["on a removed date", { occurrenceDate: "2026-12-12" }, "occurrenceDate"],
    ["on a text that is no date", { occurrenceDate: "soon" }, "occurrenceDate"],
    ["of one event with a rule", { scope: "one" as const }, "repeat"],
    ["of all events in another zone", { timeZone: "Europe/London" }, "timeZone"],
    ["of following events in another zone", { scope: "following" as const, timeZone: "Europe/London" }, "timeZone"],
    ["to a rule with no date", { repeat: saturdays({ ends: "date", until: "2026-12-01" }) }, "repeat"],
    [
      "of following events to a rule with no date",
      { scope: "following" as const, repeat: saturdays({ ends: "date", until: "2026-12-18" }) },
      "repeat",
    ],
  ])("refuses a change %s", (_case, changes, field) => {
    expect(planUpdate(stored, { ...body, ...changes })).toMatchObject({ ok: false, field });
  });
});

describe("deleting part of a series", () => {
  const stored = series(saturdays(), "2026-12-05");

  function thinned(from: SeriesRecord, scope: SeriesScope, occurrenceDate: string): SeriesRecord | null {
    const plan = planDelete(from, { scope, occurrenceDate });
    if (!plan.ok) throw new Error(`${plan.field}: ${plan.reason}`);
    return plan.series;
  }

  it("removes one date only", () => {
    const result = thinned(stored, "one", "2026-12-12");

    expect(shownDates(result, 3)).toEqual(["2026-12-05", "2026-12-19", "2026-12-26"]);
  });

  it("keeps only the dates before the third when it and the following are deleted", () => {
    const result = thinned(stored, "following", "2026-12-19");

    expect(shownDates(result)).toEqual(["2026-12-05", "2026-12-12"]);
  });

  it.each([
    ["all events", "all" as const, "2026-12-19"],
    ["this and following from the first date", "following" as const, "2026-12-05"],
  ])("deletes the series for %s", (_case, scope, date) => {
    expect(thinned(stored, scope, date)).toBeNull();
  });

  it.each([
    ["the last date", saturdays({ ends: "count", count: 2 }), "one" as const],
    ["the following of the only earlier date, removed", saturdays(), "following" as const],
  ])("deletes a series left with no date after %s", (_case, repeat, scope) => {
    const emptied = series(repeat, "2026-12-05", { removed: ["2026-12-05"] });

    expect(thinned(emptied, scope, "2026-12-12")).toBeNull();
  });

  it.each([
    ["no scope", { occurrenceDate: "2026-12-12" }, "scope"],
    ["no occurrence date", { scope: "all" as const }, "occurrenceDate"],
    ["a date the series does not give", { scope: "all" as const, occurrenceDate: "2026-12-13" }, "occurrenceDate"],
  ])("refuses a delete with %s", (_case, target, field) => {
    expect(planDelete(stored, target)).toMatchObject({ ok: false, field });
  });
});
