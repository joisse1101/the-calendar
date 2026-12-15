import { TITLE_MAX_LENGTH } from "@calendar/shared";
import { afterEach, describe, expect, test, vi } from "vitest";
import { validateForm, type FormValues, type OriginalRange } from "./validateForm";
import { TEST_TIME_ZONE } from "../test/timeZone";

const VALID: FormValues = {
  title: "  Planning  ",
  date: "2030-03-04",
  time: "09:00",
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

function range(values: Partial<FormValues>, original?: OriginalRange) {
  const result = validateForm({ ...VALID, ...values }, original);
  if (!result.ok) throw new Error(JSON.stringify(result.errors));
  return [result.fields.start, result.fields.end];
}

describe("validateForm", () => {
  test("accepts valid values and returns trimmed ISO fields, without an end for a new event", () => {
    expect(validateForm(VALID)).toEqual({
      ok: true,
      fields: { title: "Planning", start: at(4, 9), end: null, allDay: false, timeZone: TEST_TIME_ZONE, people: [] },
    });
  });

  test("reports each missing field", () => {
    const result = validateForm({ ...VALID, title: "   ", date: "", time: "" });
    expect(result).toEqual({
      ok: false,
      errors: { title: "Give the event a title.", date: "Pick a date.", time: "Pick a time." },
    });
  });

  test("does not ask for a time while all day is on", () => {
    expect(validateForm({ ...VALID, time: "", allDay: true }).ok).toBe(true);
  });

  test("reports a title longer than the limit", () => {
    const result = validateForm({ ...VALID, title: "x".repeat(TITLE_MAX_LENGTH + 1) });
    expect(result).toEqual({ ok: false, errors: { title: `Title must be at most ${TITLE_MAX_LENGTH} characters` } });
  });
});

describe("validateForm times of an edited event", () => {
  const twoHours = saved(at(4, 9), at(4, 11));

  test("a moved event keeps its length", () => {
    expect(range({ date: "2030-03-06", time: "14:30" }, twoHours)).toEqual([at(6, 14, 30), at(6, 16, 30)]);
  });

  test("an untouched event sends the same start and end", () => {
    const start = new Date(2030, 2, 4, 9, 0, 30).toISOString();
    expect(range({}, saved(start, at(4, 10)))).toEqual([start, at(4, 10)]);
  });

  test("an original without an end keeps none when moved", () => {
    expect(range({ date: "2030-03-06", time: "14:30" }, saved(at(4, 9), null))).toEqual([at(6, 14, 30), null]);
  });

  test("a timed end on a later day is dropped", () => {
    expect(range({}, saved(at(4, 9), at(5, 10)))).toEqual([at(4, 9), null]);
  });

  test("a move that would carry the end past midnight drops it", () => {
    expect(range({ time: "23:00" }, twoHours)).toEqual([at(4, 23), null]);
  });

  test("a new all-day event has no end", () => {
    expect(range({ allDay: true })).toEqual([at(4), null]);
  });

  test("an all-day event without an end keeps none", () => {
    expect(range({ allDay: true }, saved(at(4), null, { allDay: true }))).toEqual([at(4), null]);
  });

  test("all day runs from 00:00 to 23:59", () => {
    const oneDay = saved(at(4), at(4, 23, 59), { allDay: true });
    expect(range({ allDay: true }, oneDay)).toEqual([at(4), at(4, 23, 59)]);
  });

  test("a moved all-day event keeps its number of days, also across a month end", () => {
    const threeDays = saved(at(4), at(6, 23, 59), { allDay: true });
    expect(range({ allDay: true, date: "2030-03-31" }, threeDays)).toEqual([at(31), at(33, 23, 59)]);
  });

  test("turning all day on keeps the days a timed event covers", () => {
    expect(range({ allDay: true }, saved(at(4, 22), at(5, 2)))).toEqual([at(4), at(5, 23, 59)]);
  });

  test("an end at midnight does not count as another day", () => {
    expect(range({ allDay: true }, saved(at(4, 22), at(5)))).toEqual([at(4), at(4, 23, 59)]);
  });

  test("turning all day off uses the chosen time and has no end", () => {
    const threeDays = saved(at(4), at(6, 23, 59), { allDay: true });
    expect(range({ time: "12:00" }, threeDays)).toEqual([at(4, 12), null]);
  });
});

describe("validateForm time zone", () => {
  /** A zone that is not the one the tests run in. */
  const OTHER_ZONE = TEST_TIME_ZONE === "Pacific/Auckland" ? "America/Lima" : "Pacific/Auckland";

  const zoneOf = (values: Partial<FormValues>, original?: OriginalRange) => {
    const result = validateForm({ ...VALID, ...values }, original);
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

    const result = validateForm({ ...VALID, title: "Renamed" }, original);

    expect(result).toMatchObject({ ok: true, fields: { start: original.start, end: original.end, timeZone: OTHER_ZONE } });
  });

  test("a moved event sends the browser's zone", () => {
    expect(zoneOf({ time: "10:00" }, elsewhere())).toBe(TEST_TIME_ZONE);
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
