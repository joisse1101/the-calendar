import { describe, expect, test } from "vitest";
import { inputsToDate, isoToDateInput, isoToTimeInput } from "./localDateTime";

describe("localDateTime", () => {
  test("converts date and time input values to a local instant and back unchanged", () => {
    const date = inputsToDate("2030-03-04", "09:30");
    expect(date).toEqual(new Date(2030, 2, 4, 9, 30));
    const iso = date?.toISOString() ?? "";
    expect(isoToDateInput(iso)).toBe("2030-03-04");
    expect(isoToTimeInput(iso)).toBe("09:30");
  });

  test("pads single-digit months, days, hours and minutes", () => {
    const iso = new Date(2030, 0, 5, 7, 5).toISOString();
    expect(isoToDateInput(iso)).toBe("2030-01-05");
    expect(isoToTimeInput(iso)).toBe("07:05");
  });

  test("returns undefined for an empty or invalid value", () => {
    expect(inputsToDate("")).toBeUndefined();
    expect(inputsToDate("not a date")).toBeUndefined();
    expect(inputsToDate("2030-03-04", "")).toBeUndefined();
  });
});
