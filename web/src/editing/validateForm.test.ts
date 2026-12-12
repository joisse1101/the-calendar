import { TITLE_MAX_LENGTH } from "@calendar/shared";
import { describe, expect, test } from "vitest";
import { validateForm, type FormValues } from "./validateForm";

const VALID: FormValues = {
  title: "  Planning  ",
  category: "meeting",
  start: "2030-03-04T09:00",
  end: "2030-03-04T10:00",
  allDay: false,
};

describe("validateForm", () => {
  test("accepts valid values and returns trimmed ISO fields", () => {
    const result = validateForm(VALID);
    expect(result).toEqual({
      ok: true,
      fields: {
        title: "Planning",
        category: "meeting",
        start: new Date(2030, 2, 4, 9).toISOString(),
        end: new Date(2030, 2, 4, 10).toISOString(),
        allDay: false,
      },
    });
  });

  test("reports each empty required field", () => {
    const result = validateForm({ ...VALID, title: "   ", start: "", end: "" });
    expect(result).toEqual({
      ok: false,
      errors: { title: "Title is required", start: "Start is required", end: "End is required" },
    });
  });

  test("reports end before start on the end field", () => {
    const result = validateForm({ ...VALID, end: "2030-03-04T08:00" });
    expect(result).toEqual({ ok: false, errors: { end: "End must not be before the start" } });
  });

  test("accepts an end equal to the start", () => {
    expect(validateForm({ ...VALID, end: VALID.start }).ok).toBe(true);
  });

  test("reports a title longer than the limit", () => {
    const result = validateForm({ ...VALID, title: "x".repeat(TITLE_MAX_LENGTH + 1) });
    expect(result).toEqual({ ok: false, errors: { title: `Title must be at most ${TITLE_MAX_LENGTH} characters` } });
  });
});
