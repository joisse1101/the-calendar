import { describe, expect, test } from "vitest";
import { isoToLocalInput, localInputToIso } from "./localDateTime";

describe("localDateTime", () => {
  test("converts a local input value to ISO and back unchanged", () => {
    const iso = localInputToIso("2030-03-04T09:30");
    expect(iso).toBe(new Date(2030, 2, 4, 9, 30).toISOString());
    expect(isoToLocalInput(iso ?? "")).toBe("2030-03-04T09:30");
  });

  test("pads single-digit months, days and hours", () => {
    expect(isoToLocalInput(new Date(2030, 0, 5, 7, 5).toISOString())).toBe("2030-01-05T07:05");
  });

  test("returns undefined for an empty or invalid value", () => {
    expect(localInputToIso("")).toBeUndefined();
    expect(localInputToIso("not a date")).toBeUndefined();
  });
});
