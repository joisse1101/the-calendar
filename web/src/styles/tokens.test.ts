import { describe, expect, test } from "vitest";
import { COLOUR_IDS } from "@calendar/shared";
import { readTokens } from "./tokens-parse";

const tokens = readTokens();
const colourNames = (theme: "light" | "dark") =>
  Object.entries(tokens[theme])
    .filter(([, value]) => value.startsWith("#") || value.startsWith("var("))
    .map(([name]) => name)
    .sort();

describe("token stylesheet", () => {
  test("light and dark define the same colour names", () => {
    expect(colourNames("dark")).toEqual(colourNames("light"));
  });

  test("defines the design system's colour names in both themes", () => {
    const required = [
      "--bg-main", "--bg-surface", "--bg-surface-hover", "--bg-overlay", "--bg-glass",
      "--text-main", "--text-muted", "--text-dim", "--text-on-accent",
      "--brand-accent", "--brand-hover", "--brand-active", "--brand-text",
      "--color-danger", "--color-success", "--color-info",
      "--border-subtle", "--border-color", "--border-focus", "--input-bg", "--input-border",
      "--today-ring",
      "--change-added", "--change-edited", "--change-removed", "--shadow-lg",
    ];
    for (let i = 0; i < 8; i++) required.push(`--cat-${i}`);
    for (const id of [...COLOUR_IDS, "none"]) required.push(`--person-${id}`);
    for (const theme of ["light", "dark"] as const) {
      for (const name of required) expect(Object.keys(tokens[theme]), `${theme} ${name}`).toContain(name);
    }
  });

  test("no longer defines the slot colours", () => {
    for (const theme of ["light", "dark"] as const) {
      expect(Object.keys(tokens[theme]).filter((name) => name.startsWith("--editor-"))).toEqual([]);
    }
  });

  test("defines the design system's size, shape and font tokens with their values", () => {
    expect(tokens.light).toMatchObject({
      "--tap": "2.75rem",
      "--header-h": "3.5rem",
      "--tabbar-h": "3.5rem",
      "--radius-md": "0.5rem",
      "--radius": "0.625rem",
      "--font-xs": "0.75rem",
      "--font-sm": "0.8125rem",
    });
    expect(tokens.light["--font-family-display"]).toContain("Newsreader");
    expect(tokens.light["--font-family-body"]).toContain("Inter");
    expect(tokens.light["--font-family-mono"]).toContain("JetBrains Mono");
  });
});
