import { TITLE_MAX_LENGTH } from "@calendar/shared";
import { describe, expect, test } from "vitest";
import { validateForm, type FormValues, type OriginalRange } from "./validateForm";

const VALID: FormValues = {
  title: "  Planning  ",
  category: "meeting",
  date: "2030-03-04",
  time: "09:00",
  allDay: false,
};

/** A local instant in March 2030 (month index 2); days past the month roll over. */
function at(day: number, hour = 0, minute = 0): string {
  return new Date(2030, 2, day, hour, minute).toISOString();
}

function range(values: Partial<FormValues>, original?: OriginalRange) {
  const result = validateForm({ ...VALID, ...values }, original);
  if (!result.ok) throw new Error(JSON.stringify(result.errors));
  return [result.fields.start, result.fields.end];
}

describe("validateForm", () => {
  test("accepts valid values and returns trimmed ISO fields, an hour long for a new event", () => {
    expect(validateForm(VALID)).toEqual({
      ok: true,
      fields: { title: "Planning", category: "meeting", start: at(4, 9), end: at(4, 10), allDay: false },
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
  const twoHours = { start: at(4, 9), end: at(4, 11), allDay: false };

  test("a moved event keeps its length", () => {
    expect(range({ date: "2030-03-06", time: "14:30" }, twoHours)).toEqual([at(6, 14, 30), at(6, 16, 30)]);
  });

  test("an untouched event sends the same start and end", () => {
    const original = { start: new Date(2030, 2, 4, 9, 0, 30).toISOString(), end: at(5, 10), allDay: false };
    expect(range({}, original)).toEqual([original.start, original.end]);
  });

  test("all day runs from 00:00 to 23:59", () => {
    expect(range({ allDay: true })).toEqual([at(4), at(4, 23, 59)]);
  });

  test("a moved all-day event keeps its number of days, also across a month end", () => {
    const threeDays = { start: at(4), end: at(6, 23, 59), allDay: true };
    expect(range({ allDay: true, date: "2030-03-31" }, threeDays)).toEqual([at(31), at(33, 23, 59)]);
  });

  test("turning all day on keeps the days a timed event covers", () => {
    const overnight = { start: at(4, 22), end: at(5, 2), allDay: false };
    expect(range({ allDay: true }, overnight)).toEqual([at(4), at(5, 23, 59)]);
  });

  test("an end at midnight does not count as another day", () => {
    const untilMidnight = { start: at(4, 22), end: at(5), allDay: false };
    expect(range({ allDay: true }, untilMidnight)).toEqual([at(4), at(4, 23, 59)]);
  });

  test("turning all day off uses the chosen time and lasts an hour", () => {
    const threeDays = { start: at(4), end: at(6, 23, 59), allDay: true };
    expect(range({ time: "12:00" }, threeDays)).toEqual([at(4, 12), at(4, 13)]);
  });
});
