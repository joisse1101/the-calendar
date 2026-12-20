import { readdirSync, readFileSync, statSync } from "node:fs";
import { dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, test } from "vitest";

const srcRoot = join(dirname(fileURLToPath(import.meta.url)), "..");

function cssFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) return cssFiles(p);
    return p.endsWith(".css") ? [p] : [];
  });
}

const NAMED = "red|blue|green|black|white|gray|grey|orange|yellow|purple|pink|brown|cyan|magenta|silver|gold|navy|teal|maroon|olive|lime|aqua|fuchsia|coral|crimson|indigo|violet|salmon|tan|beige|ivory|khaki";

/** Returns a description of each literal colour or size found in the css text. */
export function findLiterals(css: string): string[] {
  const text = css.replace(/\/\*[\s\S]*?\*\//g, "").replace(/"[^"]*"|'[^']*'/g, '""')
    // Media conditions cannot use var(); their widths are checked against breakpoints.ts instead.
    .replace(/@media[^{]*\{/g, "@media {");
  const found: string[] = [];
  const rules: Array<[string, RegExp]> = [
    ["hex colour", /#[0-9a-fA-F]{3,8}\b/g],
    ["colour function", /\b(?:rgb|rgba|hsl|hsla|hwb|lab|lch|oklab|oklch|color)\(/g],
    ["named colour", new RegExp(`:[^;{}]*(?<![\\w-])(?:${NAMED})(?![\\w-])`, "gi")],
    ["literal size", /(?<![\w-])-?\d*\.?\d+(?:px|rem|em|pt|vh|vw|ch|ex)\b/g],
  ];
  for (const [label, re] of rules) {
    for (const m of text.matchAll(re)) found.push(`${label}: ${m[0].trim()}`);
  }
  return found;
}

describe("style check", () => {
  test("detects literals in a sample", () => {
    expect(findLiterals(".a { color: #fff; }")).not.toEqual([]);
    expect(findLiterals(".a { color: red; }")).not.toEqual([]);
    expect(findLiterals(".a { --pc: var(--person-blue); }")).toEqual([]);
    expect(findLiterals(".a { padding: 8px; }")).not.toEqual([]);
    expect(findLiterals(".a { background: rgb(0 0 0); }")).not.toEqual([]);
    expect(findLiterals("@media (max-width: 599px) { .a { margin: 0; } }")).toEqual([]);
    expect(findLiterals("@media (max-width: 599px) { .a { margin: 8px; } }")).not.toEqual([]);
    expect(findLiterals(".a { color: var(--text-main); padding: var(--space-2); margin: 0; width: 100%; }")).toEqual([]);
  });

  const files = cssFiles(srcRoot).filter((f) => !f.endsWith("tokens.css"));
  test("scans stylesheets other than tokens.css", () => {
    for (const f of files) {
      expect(findLiterals(readFileSync(f, "utf8")), relative(srcRoot, f)).toEqual([]);
    }
  });
});
