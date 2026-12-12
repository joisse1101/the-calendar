import { describe, expect, test } from "vitest";
import { readTokens } from "./tokens-parse";

const tokens = readTokens();
const colourNames = (theme: "light" | "dark") =>
  Object.keys(tokens[theme]).filter((n) => n.startsWith("--color-")).sort();

describe("token stylesheet", () => {
  test("light and dark define the same colour names", () => {
    expect(colourNames("dark")).toEqual(colourNames("light"));
  });

  test("defines the role names, categories, size, type, radius, focus and target tokens", () => {
    const names = Object.keys(tokens.light);
    const required = [
      "--color-text", "--color-text-muted", "--color-surface", "--color-surface-raised",
      "--color-border", "--color-accent", "--color-accent-text", "--color-focus",
      "--color-danger", "--color-danger-text",
      "--space-1", "--space-2", "--space-3", "--space-4", "--space-5", "--space-6",
      "--font-size-sm", "--font-size-md", "--font-size-lg", "--font-family",
      "--radius-sm", "--radius-md", "--focus-ring-width", "--target-min",
    ];
    for (const category of ["meeting", "task", "holiday", "personal"]) {
      required.push(`--color-cat-${category}-bg`, `--color-cat-${category}-text`);
    }
    for (const n of required) expect(names, n).toContain(n);
    expect(tokens.light["--target-min"]).toBe("44px");
  });
});
