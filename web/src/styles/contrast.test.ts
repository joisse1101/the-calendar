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
  // Selected strip day and current tab use accent text on accent.
  ["--color-danger-text", "--color-danger"],
  ["--color-danger", "--color-surface-raised"],
  ["--color-cat-meeting-text", "--color-cat-meeting-bg"],
  ["--color-cat-task-text", "--color-cat-task-bg"],
  ["--color-cat-holiday-text", "--color-cat-holiday-bg"],
  ["--color-cat-personal-text", "--color-cat-personal-bg"],
];

const focusPairs: Array<[string, string]> = [
  ["--color-focus", "--color-surface"],
  ["--color-focus", "--color-surface-raised"],
];

const tokens = readTokens();
const themes: Theme[] = ["light", "dark"];

function check(theme: Theme, [fg, bg]: [string, string], min: number) {
  const r = ratio(tokens[theme][fg], tokens[theme][bg]);
  expect(r, `${theme} theme: ${fg} on ${bg} is ${r.toFixed(2)}:1, needs ${min}:1`).toBeGreaterThanOrEqual(min);
}

describe("contrast", () => {
  test("helper matches known WCAG values", () => {
    expect(ratio("#000000", "#ffffff")).toBeCloseTo(21, 1);
    expect(ratio("#777777", "#777777")).toBeCloseTo(1, 5);
  });

  for (const theme of themes) {
    for (const pair of textPairs) {
      test(`text ${pair[0]} on ${pair[1]} >= 4.5:1 (${theme})`, () => check(theme, pair, 4.5));
    }
    for (const pair of focusPairs) {
      test(`focus ring ${pair[0]} on ${pair[1]} >= 3:1 (${theme})`, () => check(theme, pair, 3));
    }
  }
});
