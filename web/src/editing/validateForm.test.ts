import { TITLE_MAX_LENGTH } from "@calendar/shared";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { validateForm, whenValuesOf, type FormValues, type OriginalRange } from "./validateForm";
import { TEST_TIME_ZONE } from "../test/timeZone";

const VALID: FormValues = {
  title: "  Planning  ",
  date: "2030-03-04",
  endDate: "",
  time: "09:00",
  endTime: "",
  allDay: false,
  people: [],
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
