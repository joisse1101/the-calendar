import { COLOUR_IDS } from "@calendar/shared";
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

/** The opaque colour seen when an 8-digit `tint` is painted over the opaque `base`. */
export function blend(tint: string, base: string): string {
  const m = /^#([0-9a-f]{6})([0-9a-f]{2})$/i.exec(tint.trim());
  if (!m) throw new Error(`not an 8-digit hex colour: ${tint}`);
  const alpha = parseInt(m[2], 16) / 255;
  const channels = [0, 2, 4].map((at) => {
    const over = parseInt(m[1].slice(at, at + 2), 16);
    const under = parseInt(base.slice(at + 1, at + 3), 16);
    return Math.round(over * alpha + under * (1 - alpha)).toString(16).padStart(2, "0");
  });
  return `#${channels.join("")}`;
}

type Pair = [string, string];

const textPairs: Pair[] = [
  ["--text-main", "--bg-main"],
  ["--text-main", "--bg-surface"],
  ["--text-main", "--bg-surface-hover"],
  ["--text-main", "--bg-overlay"],
  ["--text-main", "--input-bg"],
  ["--text-muted", "--bg-main"],
  ["--text-muted", "--bg-surface"],
  ["--text-muted", "--bg-overlay"],
  ["--text-dim", "--bg-main"],
  ["--text-dim", "--bg-surface"],
  ["--text-on-accent", "--brand-accent"],
  ["--text-on-accent", "--brand-hover"],
  ["--text-on-accent", "--brand-active"],
  ["--brand-text", "--bg-surface"],
  ["--brand-text-hover", "--bg-surface"],
  ["--change-added", "--bg-surface"],
  ["--change-edited", "--bg-surface"],
  ["--change-removed", "--bg-surface"],
  ["--color-danger", "--bg-surface"],
  ["--color-danger", "--bg-overlay"],
  // The filled confirm button.
  ["--bg-main", "--color-danger"],
  // The offline banner.
  ["--warn-text", "--warn-bg"],
  // The verbs on the phone's Changes tab, which lies on the page background.
  ["--change-added", "--bg-main"],
  ["--change-edited", "--bg-main"],
  ["--change-removed", "--bg-main"],
];

/** The dark theme writes tinted notes on the hover surface instead, because its brand tint is near white. */
const lightOnlyPairs: Pair[] = [["--brand-text-dark", "--brand-surface-subtle"]];

/** The 18% of the chip's tint, as the alpha of an 8-digit hex colour. */
const CHIP_TINT_ALPHA = "2e";

/** The twelve stored colours and the neutral one. */
const PERSON_CLASSES = [...COLOUR_IDS, "none"];

/** The colour behind each of the chip's colour classes. */
const chipColours: Record<string, string> = {
  ...Object.fromEntries(PERSON_CLASSES.map((id) => [`person-${id}`, `--person-${id}`])),
  "p-all": "--brand-accent",
  "p-many": "--muted-ink",
};

/** What a chip's tint lies over: a card or an outside-month cell. */
const chipBases = ["--bg-surface", "--bg-main"];

/**
 * The colours a person's initial can have on a phone band. A band shared by several people is
 * striped across, so an initial lies over every person's tint and not only its own.
 */
const bandPeople = [...PERSON_CLASSES.map((id) => `person-${id}`), "p-many"];

/** The opaque colour of `color-mix(in srgb, colour percent, base)`. */
function mix(colour: string, percent: string, base: string): string {
  const alpha = Math.round((parseFloat(percent) / 100) * 255).toString(16).padStart(2, "0");
  return blend(`${colour}${alpha}`, base);
}

/** A band's tint over the surface, and the ink of an initial or the group icon in a colour. */
function bandColours(theme: Theme) {
  const token = (name: string) => resolve(tokens[theme], name);
  const colour = (colourClass: string) => token(chipColours[colourClass]);
  return {
    tint: (colourClass: string) => mix(colour(colourClass), token("--band-mix"), token("--bg-surface")),
    ink: (colourClass: string) => mix(colour(colourClass), token("--band-ink-mix"), token("--text-main")),
  };
}

/** Large text and non-text parts (control borders, selected outlines) need 3:1. */
const largePairs: Pair[] = [
  ["--input-border", "--bg-surface"],
  ["--input-border", "--bg-main"],
  ["--brand-accent", "--bg-surface"],
  ["--brand-accent", "--bg-main"],
];

const focusPairs: Pair[] = [
  ["--border-focus", "--bg-surface"],
  ["--border-focus", "--bg-main"],
];

const tokens = readTokens();
const themes: Theme[] = ["light", "dark"];

/** A token's value, following `var(--other)` within the same theme. */
function resolve(values: Record<string, string>, name: string): string {
  const value = values[name];
  if (value === undefined) throw new Error(`token not defined: ${name}`);
  const reference = /^var\((--[\w-]+)\)$/.exec(value);
  return reference ? resolve(values, reference[1]) : value;
}

function check(theme: Theme, [fg, bg]: Pair, min: number, from: Record<Theme, Record<string, string>> = tokens) {
  const r = ratio(resolve(from[theme], fg), resolve(from[theme], bg));
  expect(r, `${theme} theme: ${fg} on ${bg} is ${r.toFixed(2)}:1, needs ${min}:1`).toBeGreaterThanOrEqual(min);
}

describe("contrast", () => {
  test("helper matches known WCAG values", () => {
    expect(ratio("#000000", "#ffffff")).toBeCloseTo(21, 1);
    expect(ratio("#777777", "#777777")).toBeCloseTo(1, 5);
  });

  test("blending a tint over a base mixes by its alpha", () => {
    expect(blend("#00000080", "#ffffff")).toBe("#7f7f7f");
    expect(blend("#ff000000", "#102030")).toBe("#102030");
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
    expect(() => check("light", ["--text-main", "--bg-surface"], 4.5)).not.toThrow();
  });

  for (const theme of themes) {
    for (const pair of theme === "light" ? [...textPairs, ...lightOnlyPairs] : textPairs) {
      test(`text ${pair[0]} on ${pair[1]} >= 4.5:1 (${theme})`, () => check(theme, pair, 4.5));
    }
    test(`"Refresh failed" on the glass header >= 4.5:1 (${theme})`, () => {
      const header = blend(resolve(tokens[theme], "--bg-glass"), resolve(tokens[theme], "--bg-main"));
      expect(ratio(resolve(tokens[theme], "--color-danger"), header)).toBeGreaterThanOrEqual(4.5);
    });
    for (const [colourClass, colour] of Object.entries(chipColours)) {
      for (const base of chipBases) {
        // EventChip.css writes the time on Everyone's tint in the main colour.
        const time = colourClass === "p-all" ? "--text-main" : "--text-muted";
        for (const text of ["--text-main", time]) {
          test(`chip text ${text} on the ${colourClass} tint over ${base} >= 4.5:1 (${theme})`, () => {
            const tint = `${resolve(tokens[theme], colour)}${CHIP_TINT_ALPHA}`;
            const background = blend(tint, resolve(tokens[theme], base));
            expect(ratio(resolve(tokens[theme], text), background)).toBeGreaterThanOrEqual(4.5);
          });
        }
      }
    }
    for (const colourClass of Object.keys(chipColours)) {
      test(`band title on the ${colourClass} tint >= 4.5:1 (${theme})`, () => {
        const background = bandColours(theme).tint(colourClass);
        expect(ratio(resolve(tokens[theme], "--text-main"), background)).toBeGreaterThanOrEqual(4.5);
      });
    }
    for (const person of bandPeople) {
      test(`band initial of ${person} on every person's tint >= 4.5:1 (${theme})`, () => {
        const { tint, ink } = bandColours(theme);
        for (const other of bandPeople) {
          expect(ratio(ink(person), tint(other)), `over ${other}`).toBeGreaterThanOrEqual(4.5);
        }
      });
    }
    test(`band group icon on Everyone's tint >= 3:1 (${theme})`, () => {
      const { tint, ink } = bandColours(theme);
      expect(ratio(ink("p-all"), tint("p-all"))).toBeGreaterThanOrEqual(3);
    });
    for (const pair of largePairs) {
      test(`large text and icons ${pair[0]} on ${pair[1]} >= 3:1 (${theme})`, () => check(theme, pair, 3));
    }
    for (const pair of focusPairs) {
      test(`focus ring ${pair[0]} on ${pair[1]} >= 3:1 (${theme})`, () => check(theme, pair, 3));
    }
  }
});
