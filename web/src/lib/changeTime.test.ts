import { describe, expect, test } from "vitest";
import { formatChangeTime, formatLastSeen } from "./changeTime";

/** Saturday 12 December 2026, 17:00 local time. */
const NOW = new Date(2026, 11, 12, 17, 0);

function at(day: number, hour: number, minute = 0, second = 0): string {
  return new Date(2026, 11, day, hour, minute, second).toISOString();
}

describe("formatChangeTime", () => {
  test.each([
    ["under a minute", at(12, 16, 59, 30), "Just now"],
    ["a time slightly ahead of this clock", at(12, 17, 0, 30), "Just now"],
    ["under an hour", at(12, 16, 50), "10 min ago"],
    ["earlier today", at(12, 15, 30), "1 h ago"],
    ["yesterday", at(11, 16, 42), "Yesterday, 16:42"],
    ["six days ago", at(6, 8, 2), "Sun, 08:02"],
    ["a week ago", at(5, 8, 20), "5 Dec, 08:20"],
  ])("words %s", (_name, iso, expected) => {
    expect(formatChangeTime(iso, NOW)).toBe(expected);
  });
});

describe("formatLastSeen", () => {
  test.each([
    ["never", null, "Never"],
    ["under a minute", at(12, 16, 59, 30), "Just now"],
    ["under an hour", at(12, 16, 50), "10 min ago"],
    ["earlier today", at(12, 15, 0), "2 h ago"],
    ["yesterday", at(11, 16, 42), "Yesterday"],
    ["three days ago", at(9, 8, 0), "3 days ago"],
    ["a week ago", at(5, 8, 20), "5 Dec"],
  ])("words %s", (_name, iso, expected) => {
    expect(formatLastSeen(iso, NOW)).toBe(expected);
  });
});
