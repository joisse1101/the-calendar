import type { RepeatRule } from "@calendar/shared";
import { describe, expect, test } from "vitest";
import { describeRepeat } from "./describeRepeat";

const base: RepeatRule = { freq: "week", every: 1, days: [5], monthBy: "date", ends: "never" };

describe("describeRepeat", () => {
  test("a weekly rule that ends after a count", () => {
    expect(describeRepeat({ ...base, ends: "count", count: 6 }, "2030-03-09")).toBe("Every week on Sat, 6 times");
  });

  test("every other week on several days, sorted, and one time", () => {
    expect(describeRepeat({ ...base, every: 2, days: [4, 0], ends: "count", count: 1 }, "2030-03-09")).toBe(
      "Every 2 weeks on Mon, Fri, 1 time",
    );
  });

  test("a daily rule that ends on a date", () => {
    expect(describeRepeat({ ...base, freq: "day", ends: "date", until: "2030-04-02" }, "2030-03-09")).toBe(
      "Every day, until 2 April 2030",
    );
  });

  test("a monthly rule by date and by weekday", () => {
    expect(describeRepeat({ ...base, freq: "month" }, "2030-03-09")).toBe("Every month on day 9");
    expect(describeRepeat({ ...base, freq: "month", monthBy: "weekday", nth: 2 }, "2030-03-09")).toBe(
      "Every month on the second Saturday",
    );
  });

  test("the last weekday is nth 5, and the date's own nth is the fallback", () => {
    const rule: RepeatRule = { ...base, freq: "month", monthBy: "weekday", nth: 5 };
    expect(describeRepeat(rule, "2030-03-23")).toBe("Every month on the last Saturday");
    expect(describeRepeat({ ...rule, nth: undefined }, "2030-03-30")).toBe("Every month on the last Saturday");
    expect(describeRepeat({ ...rule, nth: undefined }, "2030-03-16")).toBe("Every month on the third Saturday");
  });

  test("a yearly rule", () => {
    expect(describeRepeat({ ...base, freq: "year" }, "2030-03-09")).toBe("Every year on 9 March");
  });
});
