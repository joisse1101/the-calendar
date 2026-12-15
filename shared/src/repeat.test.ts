import { describe, expect, it } from "vitest";
import {
  localTimesOf,
  normaliseRepeat,
  occurrencesInRange,
  repeatRuleSchema,
  ruleGivesDate,
  seriesDates,
  toInstant,
  toLocal,
  type RepeatingTimes,
  type RepeatRule,
} from "./repeat.js";

const HOUR = 3_600_000;
const MINUTE = 60_000;

function rule(parts: Partial<RepeatRule> = {}): RepeatRule {
  return { freq: "day", every: 1, days: [], monthBy: "date", ends: "never", ...parts };
}

/** A timed series of an hour that starts on `date` at `time` in `timeZone`. */
function series(
  repeat: RepeatRule,
  date: string,
  { time = 18 * HOUR, timeZone = "Europe/London", removed = [] as string[] } = {},
): RepeatingTimes {
  return {
    start: toInstant(date, time, timeZone),
    end: toInstant(date, time + HOUR, timeZone),
    allDay: false,
    timeZone,
    localStart: time,
    localEnd: time + HOUR,
    repeat,
    removed,
  };
}

function firstDates(repeat: RepeatRule, start: string, howMany: number): string[] {
  const dates: string[] = [];
  for (const date of seriesDates(repeat, start)) {
    dates.push(date);
    if (dates.length === howMany) break;
  }
  return dates;
}

const wholeRange = (from: string, to: string) => [`${from}T00:00:00.000Z`, `${to}T23:59:59.000Z`] as const;

describe("repeat rules", () => {
  it("gives two days of every second week", () => {
    const repeat = rule({ freq: "week", every: 2, days: [1, 3] });

    expect(firstDates(repeat, "2026-12-01", 6)).toEqual([
      "2026-12-01",
      "2026-12-03",
      "2026-12-15",
      "2026-12-17",
      "2026-12-29",
      "2026-12-31",
    ]);
  });

  it("starts on the chosen weekday after a start day that is not chosen", () => {
    const repeat = rule({ freq: "week", days: [0] });

    expect(firstDates(repeat, "2026-12-02", 2)).toEqual(["2026-12-07", "2026-12-14"]);
  });

  it("stops after N times", () => {
    const repeat = rule({ freq: "week", days: [2], ends: "count", count: 6 });

    expect([...seriesDates(repeat, "2026-12-02")]).toHaveLength(6);
  });

  it("includes the until date as the last one", () => {
    const repeat = rule({ ends: "date", until: "2026-12-05" });

    expect([...seriesDates(repeat, "2026-12-03")]).toEqual(["2026-12-03", "2026-12-04", "2026-12-05"]);
  });

  it.each([
    ["ends before its first date", rule({ ends: "date", until: "2026-11-30" }), false],
    ["ends before the first chosen weekday", rule({ freq: "week", days: [0], ends: "date", until: "2026-12-06" }), false],
    ["ends on its start date", rule({ ends: "date", until: "2026-12-02" }), true],
  ])("tells whether a rule that %s gives a date", (_case, repeat, expected) => {
    expect(ruleGivesDate(repeat, "2026-12-02")).toBe(expected);
  });

  it.each([
    ["an interval of 0", { every: 0 }, "every"],
    ["an interval of 1000", { every: 1000 }, "every"],
    ["a count of 1000", { ends: "count", count: 1000 }, "count"],
    ["no count", { ends: "count" }, "count"],
    ["no until", { ends: "date" }, "until"],
    ["no weekday", { freq: "week" }, "days"],
    ["a weekday of 7", { freq: "week", days: [7] }, "days.0"],
  ])("refuses %s", (_case, parts, field) => {
    const result = repeatRuleSchema.safeParse({ ...rule(), ...parts });

    expect(result.error?.issues.map((issue) => issue.path.join("."))).toEqual([field]);
  });
});

describe("normaliseRepeat", () => {
  it("drops the parts the frequency and ends do not use", () => {
    const sent = rule({ days: [3], monthBy: "weekday", nth: 2, until: "2027-01-01", count: 4 });

    expect(normaliseRepeat(sent, "2026-12-01")).toEqual(rule());
  });

  it("sorts weekly days and drops repeats", () => {
    const sent = rule({ freq: "week", days: [3, 1, 3] });

    expect(normaliseRepeat(sent, "2026-12-01").days).toEqual([1, 3]);
  });

  it.each([
    ["sets a missing nth from the date", undefined, "2026-12-22", 4],
    ["sets a fifth weekday to last", undefined, "2026-12-29", 5],
    ["keeps last on a fourth weekday that is the last", 5, "2026-11-24", 5],
    ["replaces an nth that does not give the date", 2, "2026-12-22", 4],
    ["replaces last on a date that is not the last", 5, "2026-12-15", 3],
  ])("%s", (_case, nth, date, expected) => {
    const sent = rule({ freq: "month", monthBy: "weekday", nth });

    expect(normaliseRepeat(sent, date).nth).toBe(expected);
  });
});

describe("dates that do not exist", () => {
  it("skips months without day 31", () => {
    expect(firstDates(rule({ freq: "month" }), "2027-01-31", 3)).toEqual(["2027-01-31", "2027-03-31", "2027-05-31"]);
  });

  it("keeps 29 February to leap years", () => {
    expect(firstDates(rule({ freq: "year" }), "2028-02-29", 2)).toEqual(["2028-02-29", "2032-02-29"]);
  });

  it("takes the last weekday of each month for a fifth weekday", () => {
    const repeat = normaliseRepeat(rule({ freq: "month", monthBy: "weekday" }), "2026-12-29");

    expect(firstDates(repeat, "2026-12-29", 3)).toEqual(["2026-12-29", "2027-01-26", "2027-02-23"]);
  });

  it("does not count a skipped month towards after N times", () => {
    const repeat = rule({ freq: "month", ends: "count", count: 3 });

    expect([...seriesDates(repeat, "2027-01-31")]).toEqual(["2027-01-31", "2027-03-31", "2027-05-31"]);
  });

  it("finds 29 February every 100 years", () => {
    const repeat = rule({ freq: "year", every: 100, ends: "count", count: 3 });

    expect([...seriesDates(repeat, "2000-02-29")]).toEqual(["2000-02-29", "2400-02-29", "2800-02-29"]);
  });

  it("ends a series that never ends in the year 9999", () => {
    const repeat = rule({ freq: "year", every: 999 });

    expect([...seriesDates(repeat, "9000-01-01")]).toEqual(["9000-01-01", "9999-01-01"]);
  });
});

describe("toInstant", () => {
  it.each([
    ["a skipped time the gap later", "2027-03-28", 1.5 * HOUR, "Europe/London", "2027-03-28T01:30:00.000Z"],
    ["a repeated time as the earlier", "2027-10-31", 1.5 * HOUR, "Europe/London", "2027-10-31T00:30:00.000Z"],
    ["a skipped southern time", "2027-10-03", 2.5 * HOUR, "Australia/Sydney", "2027-10-02T16:30:00.000Z"],
    ["a repeated southern time", "2027-04-04", 2.5 * HOUR, "Australia/Sydney", "2027-04-03T15:30:00.000Z"],
  ])("takes %s", (_case, date, time, timeZone, expected) => {
    expect(toInstant(date, time, timeZone)).toBe(expected);
  });

  it("is read back by toLocal", () => {
    const time = 23 * HOUR + 45 * MINUTE;

    expect(toLocal(toInstant("2027-01-01", time, "Pacific/Auckland"), "Pacific/Auckland")).toEqual({
      date: "2027-01-01",
      time,
    });
  });
});

describe("wall-clock time across daylight saving", () => {
  it.each([
    ["Europe/London", "2027-03-21", ["2027-03-21T18:00:00.000Z", "2027-03-28T17:00:00.000Z"]],
    ["Australia/Sydney", "2027-03-28", ["2027-03-28T07:00:00.000Z", "2027-04-04T08:00:00.000Z"]],
  ])("keeps 18:00 in %s over a clock change", (timeZone, date, expected) => {
    const repeat = rule({ freq: "week", days: [6], ends: "count", count: 2 });

    const occurrences = occurrencesInRange(series(repeat, date, { timeZone }), ...wholeRange(date, "2027-04-30"));

    expect(occurrences.map((occurrence) => occurrence.start)).toEqual(expected);
  });

  it("moves a skipped 01:30 to 02:30 for that day only", () => {
    const daily = series(rule(), "2027-03-27", { time: 1.5 * HOUR });

    const occurrences = occurrencesInRange(daily, ...wholeRange("2027-03-27", "2027-03-29"));

    // 01:30 GMT, 02:30 BST, 01:30 BST.
    expect(occurrences.map((occurrence) => occurrence.start)).toEqual([
      "2027-03-27T01:30:00.000Z",
      "2027-03-28T01:30:00.000Z",
      "2027-03-29T00:30:00.000Z",
    ]);
  });

  it("takes the first of a repeated 01:30", () => {
    const daily = series(rule(), "2027-10-30", { time: 1.5 * HOUR });

    const occurrences = occurrencesInRange(daily, ...wholeRange("2027-10-31", "2027-10-31"));

    expect(occurrences.map((occurrence) => occurrence.start)).toEqual(["2027-10-31T00:30:00.000Z"]);
  });

  it("keeps the local length when a clock change leaves none between start and end", () => {
    // 01:30 to 02:15, on a day when 01:30 lands at 02:30.
    const daily = {
      ...series(rule(), "2027-03-27", { time: 1.5 * HOUR }),
      end: "2027-03-27T02:15:00.000Z",
      localEnd: 2.25 * HOUR,
    };

    const [occurrence] = occurrencesInRange(daily, ...wholeRange("2027-03-28", "2027-03-28"));

    expect(occurrence).toEqual({
      date: "2027-03-28",
      start: "2027-03-28T01:30:00.000Z",
      end: "2027-03-28T02:15:00.000Z",
    });
  });
});

describe("series local times", () => {
  it("reads them from an event's own instants", () => {
    const event = series(rule(), "2027-06-01", { time: 18 * HOUR });

    expect(localTimesOf(event)).toEqual({ localStart: 18 * HOUR, localEnd: 19 * HOUR });
    expect(localTimesOf({ ...event, end: null })).toEqual({ localStart: 18 * HOUR, localEnd: null });
  });

  it("takes the times from them and not from an anchor on a day that skips them", () => {
    // The anchor's instants read 02:30 to 03:30.
    const daily = series(rule(), "2027-03-28", { time: 1.5 * HOUR });

    const [, next] = occurrencesInRange(daily, ...wholeRange("2027-03-28", "2027-03-29"));

    expect(next).toEqual({ date: "2027-03-29", start: "2027-03-29T00:30:00.000Z", end: "2027-03-29T01:30:00.000Z" });
  });
});

describe("occurrencesInRange", () => {
  it("finds the dates of a daily series started years earlier", () => {
    const daily = series(rule(), "2001-05-01", { timeZone: "UTC" });

    const occurrences = occurrencesInRange(daily, ...wholeRange("2027-06-01", "2027-06-03"));

    expect(occurrences.map((occurrence) => occurrence.date)).toEqual(["2027-06-01", "2027-06-02", "2027-06-03"]);
  });

  it.each([
    ["every third week", rule({ freq: "week", every: 3, days: [0] }), ["2027-06-07", "2027-06-28"]],
    ["every seventeenth month", rule({ freq: "month", every: 17 }), ["2027-06-01"]],
    ["every second year", rule({ freq: "year", every: 2 }), []],
  ])("jumps to the range in step with a series %s", (_case, repeat, expected) => {
    const old = series(repeat, "2026-01-01", { timeZone: "UTC" });
    const occurrences = occurrencesInRange(old, ...wholeRange("2027-06-01", "2027-06-30"));

    expect(occurrences.map((occurrence) => occurrence.date)).toEqual(expected);
  });

  it("leaves out removed dates, which still count", () => {
    const repeat = rule({ ends: "count", count: 3 });
    const daily = series(repeat, "2027-06-01", { removed: ["2027-06-02"] });

    const occurrences = occurrencesInRange(daily, ...wholeRange("2027-06-01", "2027-06-30"));

    expect(occurrences.map((occurrence) => occurrence.date)).toEqual(["2027-06-01", "2027-06-03"]);
  });

  it("lists an all-day occurrence that runs into the range", () => {
    const monthly: RepeatingTimes = {
      start: "2027-01-30T00:00:00.000Z",
      end: "2027-02-02T23:59:00.000Z",
      allDay: true,
      timeZone: "UTC",
      localStart: 0,
      localEnd: 23 * HOUR + 59 * MINUTE,
      repeat: rule({ freq: "month" }),
      removed: [],
    };

    expect(occurrencesInRange(monthly, ...wholeRange("2027-02-01", "2027-02-28"))).toEqual([
      { date: "2027-01-30", start: "2027-01-30T00:00:00.000Z", end: "2027-02-02T23:59:00.000Z" },
    ]);
  });

  it("lists an occurrence without an end only in a range that holds its start", () => {
    const daily = { ...series(rule(), "2027-06-01", { timeZone: "UTC" }), end: null, localEnd: null };

    const occurrences = occurrencesInRange(daily, "2027-06-02T18:30:00.000Z", "2027-06-03T18:00:00.000Z");

    expect(occurrences).toEqual([{ date: "2027-06-03", start: "2027-06-03T18:00:00.000Z", end: null }]);
  });
});
