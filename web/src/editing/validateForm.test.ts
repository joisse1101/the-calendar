import { TITLE_MAX_LENGTH } from "@calendar/shared";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { customFrom } from "./repeatValues";
import { repeatValuesFor, validateForm, whenValuesOf, type FormValues, type OriginalRange } from "./validateForm";
import { TEST_TIME_ZONE } from "../test/timeZone";

const VALID: FormValues = {
  title: "  Planning  ",
  date: "2030-03-04",
  endDate: "",
  time: "09:00",
  endTime: "",
  allDay: false,
  people: [],
  repeat: "none",
  custom: customFrom(null, "2030-03-04"),
  scope: "one",
};

/** A local instant in March 2030 (month index 2); days past the month roll over. */
function at(day: number, hour = 0, minute = 0): string {
  return new Date(2030, 2, day, hour, minute).toISOString();
}

/** A saved event from before time zones were stored, unless `overrides` says otherwise. */
function saved(start: string, end: string | null, overrides: Partial<OriginalRange> = {}): OriginalRange {
  return { start, end, allDay: false, timeZone: null, ...overrides };
}

/** The fields as the form opens `original`, with `changes` typed over them. */
function opened(original: OriginalRange, changes: Partial<FormValues> = {}): FormValues {
  return { ...VALID, ...whenValuesOf(original), ...changes };
}

function range(values: FormValues, original?: OriginalRange) {
  const result = validateForm(values, original);
  if (!result.ok) throw new Error(JSON.stringify(result.errors));
  return [result.fields.start, result.fields.end];
}

function errorsOf(values: Partial<FormValues>) {
  const result = validateForm({ ...VALID, ...values });
  return result.ok ? {} : result.errors;
}

describe("validateForm", () => {
  test("accepts valid values and returns trimmed ISO fields, without an end for a new event", () => {
    expect(validateForm(VALID)).toEqual({
      ok: true,
      fields: { title: "Planning", start: at(4, 9), end: null, allDay: false, timeZone: TEST_TIME_ZONE, people: [], repeat: null },
    });
  });

  test("reports each missing field", () => {
    expect(errorsOf({ title: "   ", date: "", time: "" })).toEqual({
      title: "Give the event a title.",
      date: "Pick a date.",
      time: "Pick a start time.",
    });
  });

  test("does not ask for a time while all day is on", () => {
    expect(validateForm({ ...VALID, time: "", allDay: true }).ok).toBe(true);
  });

  test("reports a title longer than the limit", () => {
    expect(errorsOf({ title: "x".repeat(TITLE_MAX_LENGTH + 1) })).toEqual({
      title: `Title must be at most ${TITLE_MAX_LENGTH} characters`,
    });
  });

  test("sends the typed end time on the start's date", () => {
    expect(range({ ...VALID, endTime: "10:30" })).toEqual([at(4, 9), at(4, 10, 30)]);
  });

  test.each(["09:00", "08:59"])("refuses an end time of %s for a 09:00 start", (endTime) => {
    expect(errorsOf({ endTime })).toEqual({ endTime: "The end time must be after the start time." });
  });

  test("ends an all-day event at 23:59 of the end date", () => {
    expect(range({ ...VALID, allDay: true, endDate: "2030-03-06" })).toEqual([at(4), at(6, 23, 59)]);
  });

  test("accepts an end date on the start date", () => {
    expect(range({ ...VALID, allDay: true, endDate: "2030-03-04" })).toEqual([at(4), at(4, 23, 59)]);
  });

  test("refuses an end date before the start date", () => {
    expect(errorsOf({ allDay: true, endDate: "2030-03-03" })).toEqual({ endDate: "The end date is before the start date." });
  });

  test("ignores the end date of a timed event and the end time of an all-day one", () => {
    expect(range({ ...VALID, endDate: "2030-03-01" })).toEqual([at(4, 9), null]);
    expect(range({ ...VALID, allDay: true, endTime: "01:00" })).toEqual([at(4), null]);
  });
});

describe("whenValuesOf", () => {
  test("fills the end time of a timed event that ends on the start day", () => {
    expect(whenValuesOf(saved(at(4, 9), at(4, 11)))).toMatchObject({ endDate: "", time: "09:00", endTime: "11:00" });
  });

  test.each([
    ["on a later day", at(5, 10)],
    ["at the start", at(4, 9)],
  ])("leaves the end time empty when the stored end is %s", (_, end) => {
    expect(whenValuesOf(saved(at(4, 9), end)).endTime).toBe("");
  });

  test.each([
    ["a later day", at(6, 23, 59), "2030-03-06"],
    ["the start day", at(4, 23, 59), ""],
    ["midnight after the start day", at(5), ""],
  ])("fills the end date of an all-day event only for %s", (_, end, endDate) => {
    expect(whenValuesOf(saved(at(4), end, { allDay: true })).endDate).toBe(endDate);
  });
});

describe("validateForm times of an edited event", () => {
  const twoHours = saved(at(4, 9), at(4, 11));

  test("a changed start leaves the end where it was", () => {
    const original = saved(at(4, 10), at(4, 12));

    expect(range(opened(original, { time: "11:00" }), original)).toEqual([at(4, 11), at(4, 12)]);
  });

  test("a moved date keeps the times of the fields", () => {
    expect(range(opened(twoHours, { date: "2030-03-06" }), twoHours)).toEqual([at(6, 9), at(6, 11)]);
  });

  test("a start moved past the end is refused and the end is not dropped", () => {
    const result = validateForm(opened(twoHours, { time: "23:00" }), twoHours);

    expect(result).toEqual({ ok: false, errors: { endTime: "The end time must be after the start time." } });
  });

  test("an untouched event sends the same start and end", () => {
    const original = saved(new Date(2030, 2, 4, 9, 0, 30).toISOString(), at(4, 10));

    expect(range(opened(original), original)).toEqual([original.start, original.end]);
  });

  test("a cleared end time sends no end", () => {
    expect(range(opened(twoHours, { endTime: "" }), twoHours)).toEqual([at(4, 9), null]);
  });

  test("a timed end on a later day is dropped", () => {
    const original = saved(at(4, 9), at(5, 10));

    expect(range(opened(original), original)).toEqual([at(4, 9), null]);
  });

  test("a moved all-day event with an end date before the new start is refused", () => {
    const threeDays = saved(at(4), at(6, 23, 59), { allDay: true });

    const result = validateForm(opened(threeDays, { date: "2030-03-07" }), threeDays);

    expect(result).toEqual({ ok: false, errors: { endDate: "The end date is before the start date." } });
  });

  test("turning all day on keeps the days a timed event covers", () => {
    const original = saved(at(4, 22), at(5, 2));

    expect(range(opened(original, { allDay: true }), original)).toEqual([at(4), at(5, 23, 59)]);
  });

  test("turning all day off uses the chosen time and has no end", () => {
    const threeDays = saved(at(4), at(6, 23, 59), { allDay: true });

    expect(range(opened(threeDays, { allDay: false }), threeDays)).toEqual([at(4, 12), null]);
  });
});

describe("validateForm in an hour that clocks repeat", () => {
  // In London the clocks go back from 02:00 to 01:00 on 27 October 2030; these are the second pass.
  const second = (minute: number) => `2030-10-27T01:${minute}:00.000Z`;

  beforeEach(() => {
    vi.stubEnv("TZ", "Europe/London");
  });

  afterEach(() => {
    // Removing TZ alone does not always bring the old zone back, so it is named first.
    vi.stubEnv("TZ", TEST_TIME_ZONE);
    vi.unstubAllEnvs();
  });

  test("an untouched start and end keep their instants", () => {
    const original = saved(second(30), second(45));

    expect(range(opened(original), original)).toEqual([second(30), second(45)]);
  });

  test("a new end time after an untouched start is taken from the same pass", () => {
    const original = saved(second(30), second(45));

    expect(range(opened(original, { endTime: "01:50" }), original)).toEqual([second(30), second(50)]);
  });
});

describe("validateForm time zone", () => {
  /** A zone that is not the one the tests run in. */
  const OTHER_ZONE = TEST_TIME_ZONE === "Pacific/Auckland" ? "America/Lima" : "Pacific/Auckland";

  const zoneOf = (changes: Partial<FormValues>, original?: OriginalRange) => {
    const result = validateForm(original ? opened(original, changes) : { ...VALID, ...changes }, original);
    return result.ok ? result.fields.timeZone : result.errors;
  };

  /** A range that is on one day in `timeZone` whatever the browser's zone is. */
  const elsewhere = () => {
    const start = at(4, 9);
    return saved(start, new Date(Date.parse(start) + 60_000).toISOString(), { timeZone: OTHER_ZONE });
  };

  afterEach(() => {
    vi.restoreAllMocks();
  });

  test("an edit that moves nothing sends the stored start, end and zone", () => {
    const original = elsewhere();

    const result = validateForm(opened(original, { title: "Renamed" }), original);

    expect(result).toMatchObject({ ok: true, fields: { start: original.start, end: original.end, timeZone: OTHER_ZONE } });
  });

  test.each([
    ["end time", { endTime: "" }],
    ["start time", { time: "08:00" }],
  ])("a changed %s sends the browser's zone", (_, changes) => {
    expect(zoneOf(changes, saved(at(4, 9), at(4, 10), { timeZone: OTHER_ZONE }))).toBe(TEST_TIME_ZONE);
  });

  test("a changed end date of an all-day event sends the browser's zone", () => {
    const original = saved(at(4), at(6, 23, 59), { allDay: true, timeZone: OTHER_ZONE });

    expect(zoneOf({ endDate: "2030-03-07" }, original)).toBe(TEST_TIME_ZONE);
  });

  test("a moved event sends the browser's zone", () => {
    expect(zoneOf({ time: "08:00" }, elsewhere())).toBe(TEST_TIME_ZONE);
  });

  test("an untouched event without a stored zone sends the browser's zone", () => {
    expect(zoneOf({}, saved(at(4, 9), at(4, 10)))).toBe(TEST_TIME_ZONE);
  });

  test("sends UTC when the browser names no usable zone", () => {
    const options = Intl.DateTimeFormat().resolvedOptions();
    vi.spyOn(Intl.DateTimeFormat.prototype, "resolvedOptions").mockReturnValue({ ...options, timeZone: "" });

    expect(zoneOf({})).toBe("UTC");
  });
});

describe("validateForm repeat fields", () => {
  const weekly = { freq: "week" as const, every: 1, days: [0], monthBy: "date" as const, ends: "never" as const };

  function sent(changes: Partial<FormValues>) {
    const result = validateForm({ ...VALID, ...changes });
    if (!result.ok) throw new Error(JSON.stringify(result.errors));
    return result.fields.repeat;
  }

  test.each([
    ["day", { freq: "day", every: 1, days: [], monthBy: "date", ends: "never" }],
    ["week", weekly],
    ["month", { freq: "month", every: 1, days: [], monthBy: "date", ends: "never" }],
    ["year", { freq: "year", every: 1, days: [], monthBy: "date", ends: "never" }],
  ] as const)("a preset of %s sends a rule on the first day", (repeat, rule) => {
    // 4 March 2030 is a Monday.
    expect(sent({ repeat })).toMatchObject(rule);
  });

  test("a custom monthly rule by weekday sends no weekday number, which the server sets from the date", () => {
    const custom = { ...customFrom(null, VALID.date), unit: "month" as const, monthBy: "weekday" as const };

    const rule = sent({ repeat: "custom", custom });

    expect(rule).toMatchObject({ freq: "month", monthBy: "weekday" });
    expect(rule).not.toHaveProperty("nth");
  });

  test("a custom rule sends its interval, days and end", () => {
    const custom = { ...customFrom(null, VALID.date), every: "2", days: [0, 2], ends: "count" as const, count: "6" };

    expect(sent({ repeat: "custom", custom })).toEqual({
      freq: "week",
      every: 2,
      days: [0, 2],
      monthBy: "date",
      ends: "count",
      count: 6,
    });
  });

  const errorsFor = (custom: Partial<ReturnType<typeof customFrom>>) =>
    errorsOf({ repeat: "custom", custom: { ...customFrom(null, VALID.date), ...custom } });

  test.each(["0", "", "-1", "1.5"])("refuses an interval of %j", (every) => {
    expect(errorsFor({ every })).toEqual({ repeatEvery: "Say how often it repeats, 1 or more." });
  });

  test("refuses an interval above the highest the server takes", () => {
    expect(errorsFor({ every: "1000" })).toEqual({ repeatEvery: "Say how often it repeats, 999 at most." });
  });

  test("refuses a weekly rule with no day", () => {
    expect(errorsFor({ days: [] })).toEqual({ repeatDays: "Pick at least one day to repeat on." });
  });

  test("does not ask for a day of a monthly rule", () => {
    expect(errorsFor({ unit: "month", days: [] })).toEqual({});
  });

  test.each(["", "2030-03-03"])("refuses a repeat end date of %j before the first day", (until) => {
    expect(errorsFor({ ends: "date", until })).toEqual({ repeatEnd: "Pick a repeat end date on or after the first day." });
  });

  test("accepts a repeat end date on the first day", () => {
    expect(errorsFor({ ends: "date", until: "2030-03-04" })).toEqual({});
  });

  test.each(["0", "", "2.5"])("refuses a count of %j", (count) => {
    expect(errorsFor({ ends: "count", count })).toEqual({ repeatCount: "Say how many times it happens, 1 or more." });
  });

  test("ignores a count that is not the end", () => {
    expect(errorsFor({ ends: "never", count: "0" })).toEqual({});
  });

  test("a rule that gives no date from the first day is shown as the repeat end message", () => {
    // 6 March 2030 is a Wednesday; Mondays only, ending the next day, give no date.
    const custom = { ...customFrom(null, "2030-03-06"), days: [0], ends: "date" as const, until: "2030-03-07" };

    expect(errorsOf({ date: "2030-03-06", repeat: "custom", custom })).toEqual({
      repeatEnd: "Pick a repeat end date on or after the first day.",
    });
  });
});

describe("validateForm on one date of a series", () => {
  const weekly = { freq: "week" as const, every: 1, days: [0], monthBy: "date" as const, ends: "never" as const };
  const occurrence = saved(at(11, 9), at(11, 10), {
    timeZone: TEST_TIME_ZONE,
    repeat: { ...weekly, nth: undefined },
    occurrenceDate: "2030-03-11",
  });

  function fieldsOf(scope: FormValues["scope"], changes: Partial<FormValues> = {}) {
    const result = validateForm({ ...opened(occurrence, changes), ...repeatValuesFor(occurrence), scope, ...changes }, occurrence);
    if (!result.ok) throw new Error(JSON.stringify(result.errors));
    return result.fields;
  }

  test("This event sends no rule, whatever the hidden fields say", () => {
    const custom = { ...customFrom(null, "2030-03-11"), every: "0" };

    expect(fieldsOf("one", { repeat: "custom", custom }).repeat).toBeNull();
  });

  test("the other choices send the series' rule as stored while the fields are unchanged", () => {
    expect(fieldsOf("all").repeat).toEqual(occurrence.repeat);
    expect(fieldsOf("following").repeat).toEqual(occurrence.repeat);
  });

  test("a weekly series saved for all with its rule changed sends the new rule", () => {
    const rule = fieldsOf("all", { repeat: "custom", custom: { ...customFrom(occurrence.repeat ?? null, "2030-03-11"), every: "2" } }).repeat;

    expect(rule).toEqual({ freq: "week", every: 2, days: [0], monthBy: "date", ends: "never" });
  });

  test("a changed date drops the stored nth and keeps the stored zone", () => {
    const monthly = { freq: "month" as const, every: 1, days: [], monthBy: "weekday" as const, nth: 5, ends: "never" as const };
    const last = saved(at(11, 9), at(11, 10), { timeZone: TEST_TIME_ZONE, repeat: monthly, occurrenceDate: "2030-03-11" });
    const base = { ...opened(last), ...repeatValuesFor(last), scope: "all" as const };

    const sameDate = validateForm({ ...base, title: "Renamed" }, last);
    const movedDate = validateForm({ ...base, date: "2030-03-12" }, last);

    expect(sameDate).toMatchObject({ ok: true, fields: { repeat: monthly } });
    expect(movedDate).toMatchObject({ ok: true, fields: { repeat: { monthBy: "weekday" }, timeZone: TEST_TIME_ZONE } });
    expect(movedDate.ok && movedDate.fields.repeat).not.toHaveProperty("nth");
  });
});

describe("validateForm from a zone on the other side of midnight", () => {
  const BROWSER_ZONE = "America/New_York";
  const SERIES_ZONE = "Europe/London";
  const saturdays = { freq: "week" as const, every: 1, days: [5], monthBy: "date" as const, ends: "never" as const };

  beforeEach(() => {
    vi.stubEnv("TZ", BROWSER_ZONE);
  });

  afterEach(() => {
    vi.stubEnv("TZ", TEST_TIME_ZONE);
    vi.unstubAllEnvs();
  });

  /** The Saturday 16 March 2030 of a London series, which is Friday evening in New York. */
  const timed = () =>
    saved("2030-03-16T00:30:00.000Z", "2030-03-16T01:30:00.000Z", {
      timeZone: SERIES_ZONE,
      repeat: saturdays,
      occurrenceDate: "2030-03-16",
    });

  /** The same, all day: Saturday in London is from Friday 20:00 in New York. */
  const allDay = () =>
    saved("2030-03-16T00:00:00.000Z", "2030-03-16T23:59:00.000Z", {
      allDay: true,
      timeZone: SERIES_ZONE,
      repeat: saturdays,
      occurrenceDate: "2030-03-16",
    });

  function save(original: OriginalRange, changes: Partial<FormValues>) {
    const result = validateForm({ ...opened(original), ...repeatValuesFor(original), scope: "all", ...changes }, original);
    if (!result.ok) throw new Error(JSON.stringify(result.errors));
    return result.fields;
  }

  test("a timed series opens on the browser's day and weekday", () => {
    const original = timed();

    expect(whenValuesOf(original).date).toBe("2030-03-15");
    expect(repeatValuesFor(original)).toMatchObject({ repeat: "week", custom: { days: [4] } });
  });

  test("an unchanged save of a timed series sends its start, end, zone and rule as stored", () => {
    const original = timed();

    expect(save(original, { title: "Renamed" })).toMatchObject({
      start: original.start,
      end: original.end,
      timeZone: SERIES_ZONE,
      repeat: saturdays,
    });
  });

  test("a rule change of a timed series keeps its Saturdays and its zone", () => {
    const original = timed();
    const custom = { ...repeatValuesFor(original).custom, ends: "date" as const, until: "2030-06-14" };

    const fields = save(original, { repeat: "custom", custom });

    expect(fields).toMatchObject({ start: original.start, timeZone: SERIES_ZONE });
    expect(fields.repeat).toEqual({ ...saturdays, ends: "date", until: "2030-06-15" });
  });

  test("a time change of a timed series is the typed browser time, in the series' zone, on the same Saturday", () => {
    const original = timed();

    const fields = save(original, { time: "21:00" });

    expect(fields).toMatchObject({ start: "2030-03-16T01:00:00.000Z", end: original.end, timeZone: SERIES_ZONE });
    expect(fields.repeat).toEqual(original.repeat);
  });

  test("an unchanged save of an all-day series sends its start, end, zone and rule as stored", () => {
    const original = allDay();

    expect(save(original, { title: "Renamed" })).toMatchObject({
      start: original.start,
      end: original.end,
      timeZone: SERIES_ZONE,
      repeat: saturdays,
    });
  });

  test("a rule change of an all-day series keeps its Saturdays", () => {
    const original = allDay();
    const custom = { ...repeatValuesFor(original).custom, every: "2" };

    const fields = save(original, { repeat: "custom", custom });

    expect(fields).toMatchObject({ start: original.start, timeZone: SERIES_ZONE });
    expect(fields.repeat).toEqual({ ...saturdays, every: 2 });
  });

  test("a changed end date of an all-day series is sent as 23:59 of that day in the series' zone", () => {
    const original = allDay();

    const fields = save(original, { endDate: "2030-03-17" });

    expect(fields).toMatchObject({ start: original.start, end: "2030-03-18T23:59:00.000Z", timeZone: SERIES_ZONE });
  });

  test("a start moved to another day sends the weekdays of the sent start", () => {
    const original = timed();
    const custom = { ...repeatValuesFor(original).custom, days: [4, 2] };

    // Thursday 20:30 on 14 March in New York is Friday 00:30 in London, so the browser's Friday and Wednesday are Saturday and Thursday there.
    const fields = save(original, { repeat: "custom", custom, date: "2030-03-14", time: "20:30", endTime: "21:30" });

    expect(fields.start).toBe("2030-03-15T00:30:00.000Z");
    expect(fields.repeat).toMatchObject({ days: [3, 5] });
  });
});

describe("validateForm all day from a zone that is a day ahead of the series' time", () => {
  const SERIES_ZONE = "Europe/London";
  const saturdays = { freq: "week" as const, every: 1, days: [5], monthBy: "date" as const, ends: "never" as const };

  beforeEach(() => {
    vi.stubEnv("TZ", "Europe/Berlin");
  });

  afterEach(() => {
    vi.stubEnv("TZ", TEST_TIME_ZONE);
    vi.unstubAllEnvs();
  });

  /** Saturday 16 March 2030, 23:30 in London, which is 00:30 on Sunday in Berlin. */
  const late = () =>
    saved("2030-03-16T23:30:00.000Z", "2030-03-17T00:30:00.000Z", {
      timeZone: SERIES_ZONE,
      repeat: saturdays,
      occurrenceDate: "2030-03-16",
    });

  test("switching All day on keeps the date the form shows, as that day in the series' zone", () => {
    const original = late();
    const values = { ...opened(original, { allDay: true }), ...repeatValuesFor(original), scope: "all" as const };

    const result = validateForm(values, original);

    expect(values.date).toBe("2030-03-17");
    expect(result).toMatchObject({ ok: true, fields: { start: "2030-03-17T00:00:00.000Z", timeZone: SERIES_ZONE } });
  });
});

describe("validateForm repeat end of a whole series", () => {
  const daily = { freq: "day" as const, every: 1, days: [], monthBy: "date" as const, ends: "never" as const };
  const occurrence = saved(at(11, 9), at(11, 10), { timeZone: TEST_TIME_ZONE, repeat: daily, occurrenceDate: "2030-03-11" });

  function endedOn(scope: FormValues["scope"], until: string) {
    const custom = { ...repeatValuesFor(occurrence).custom, ends: "date" as const, until };
    return validateForm({ ...opened(occurrence), ...repeatValuesFor(occurrence), scope, repeat: "custom", custom }, occurrence);
  }

  test("all events may end before the opened occurrence", () => {
    expect(endedOn("all", "2030-03-08")).toMatchObject({ ok: true, fields: { repeat: { ends: "date", until: "2030-03-08" } } });
  });

  test("all events still need a repeat end date", () => {
    expect(endedOn("all", "")).toMatchObject({ ok: false, errors: { repeatEnd: expect.any(String) } });
  });

  test("this and following events may not end before the opened occurrence", () => {
    expect(endedOn("following", "2030-03-08")).toMatchObject({ ok: false, errors: { repeatEnd: expect.any(String) } });
  });
});
