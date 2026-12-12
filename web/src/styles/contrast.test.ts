import { describe, expect, test } from "vitest";
import { readTokens, type Theme } from "./tokens-parse";

/** WCAG 2.x relative luminance and contrast ratio. */
function channel(v: number): number {
  const c = v / 255;
  return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
}

export function luminance(hex: string): number {
  const m = /^#([0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) throw new Error(`not a 6-digit hex colour: ${hex}`);
  const n = parseInt(m[1], 16);
  return 0.2126 * channel((n >> 16) & 255) + 0.7152 * channel((n >> 8) & 255) + 0.0722 * channel(n & 255);
}

export function ratio(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

const textPairs: Array<[string, string]> = [
  ["--color-text", "--color-surface"],
  ["--color-text", "--color-surface-raised"],
  ["--color-text-muted", "--color-surface"],
  ["--color-text-muted", "--color-surface-raised"],
  ["--color-accent-text", "--color-accent"],
  // Selected strip day and current tab use accent text on accent; the tab bar and the sheet panel sit on raised surface.
  ["--color-danger-text", "--color-danger"],
  ["--color-danger", "--color-surface-raised"],
  ["--color-cat-meeting-text", "--color-cat-meeting-bg"],
  ["--color-cat-task-text", "--color-cat-task-bg"],
  ["--color-cat-holiday-text", "--color-cat-holiday-bg"],
  ["--color-cat-personal-text", "--color-cat-personal-bg"],
];

/** Large text and non-text parts (icons, control borders, the selected strip day outline) need 3:1. */
const largePairs: Array<[string, string]> = [
  ["--color-border", "--color-surface"],
  ["--color-border", "--color-surface-raised"],
  ["--color-accent", "--color-surface"],
  ["--color-accent", "--color-surface-raised"],
];

const focusPairs: Array<[string, string]> = [
  ["--color-focus", "--color-surface"],
  ["--color-focus", "--color-surface-raised"],
];

const tokens = readTokens();
const themes: Theme[] = ["light", "dark"];

function check(theme: Theme, [fg, bg]: [string, string], min: number, from: Record<Theme, Record<string, string>> = tokens) {
  const r = ratio(from[theme][fg], from[theme][bg]);
  expect(r, `${theme} theme: ${fg} on ${bg} is ${r.toFixed(2)}:1, needs ${min}:1`).toBeGreaterThanOrEqual(min);
}

describe("contrast", () => {
  test("helper matches known WCAG values", () => {
    expect(ratio("#000000", "#ffffff")).toBeCloseTo(21, 1);
    expect(ratio("#777777", "#777777")).toBeCloseTo(1, 5);
  });

  test("the checker reports a pair below the minimum (failing path)", () => {
    const sample = {
      light: { "--a": "#777777", "--b": "#888888" },
      dark: { "--a": "#777777", "--b": "#888888" },
    };
    expect(ratio("#777777", "#888888")).toBeLessThan(3);
    for (const theme of themes) {
      expect(() => check(theme, ["--a", "--b"], 4.5, sample)).toThrow(/needs 4.5:1/);
      expect(() => check(theme, ["--a", "--b"], 3, sample)).toThrow(/needs 3:1/);
    }
    // A sufficient pair does not throw.
    expect(() => check("light", ["--color-text", "--color-surface"], 4.5)).not.toThrow();
  });

  for (const theme of themes) {
    for (const pair of textPairs) {
      test(`text ${pair[0]} on ${pair[1]} >= 4.5:1 (${theme})`, () => check(theme, pair, 4.5));
    }
    for (const pair of largePairs) {
      test(`large text and icons ${pair[0]} on ${pair[1]} >= 3:1 (${theme})`, () => check(theme, pair, 3));
    }
    for (const pair of focusPairs) {
      test(`focus ring ${pair[0]} on ${pair[1]} >= 3:1 (${theme})`, () => check(theme, pair, 3));
    }
  }
});
