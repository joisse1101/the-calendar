import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, test } from "vitest";
import { readComponentCss } from "../components/cssRules";

const srcRoot = join(dirname(fileURLToPath(import.meta.url)), "..");

/** The selector of every rule that holds the declaration, read from the CSS with its comments taken out. */
function selectorsWith(css: string, declaration: string): string[] {
  const rules = css.replace(/\/\*[\s\S]*?\*\//g, "");
  return [...rules.matchAll(/([^{}]+)\{([^{}]*)\}/g)].filter((rule) => rule[2].includes(declaration)).map((rule) => rule[1].trim());
}

describe("phone month grid styles", () => {
  const css = readFileSync(join(srcRoot, "views", "PhoneCalendar.css"), "utf8");

  test("the selected-day ring is its own rule, under the selected cell only", () => {
    const rings = selectorsWith(css, "box-shadow: 0 0 0 var(--focus-ring-width) var(--border-focus)");
    expect(rings).toEqual(['.phone-calendar__cell[aria-selected="true"] .phone-calendar__number']);
  });

  test("no selector holds a comment between its parts", () => {
    const selectors = [...css.matchAll(/([^{}]+)\{/g)].map((match) => match[1].replace(/^(\s*\/\*[\s\S]*?\*\/)+/, ""));
    for (const selector of selectors) expect(selector).not.toContain("/*");
  });

  test("the number line and the camera mark are positioned in every cell", () => {
    expect(selectorsWith(css, "position: relative")).toContain(".phone-calendar__numline");
    expect(selectorsWith(css, "left: 100%")).toEqual([".phone-calendar__numline .camera-mark"]);
  });
});

describe("camera day styles", () => {
  test("a timeline label never wraps", () => {
    expect(selectorsWith(readComponentCss("../views/CameraTimeline"), "white-space: nowrap")).toContain(".camera-timeline__tick");
  });

  test("the step buttons never wrap and the viewer stacks up to the tablet edge", () => {
    const css = readComponentCss("../views/CameraViewer");
    expect(selectorsWith(css, "white-space: nowrap")).toContain(".camera-viewer__steps > *");
    expect(css).toMatch(/@media \(max-width: 1023px\)\s*\{\s*\.camera-card\.camera-viewer\s*\{\s*flex-direction: column;/);
  });
});

describe("page shell styles", () => {
  test("the root keeps room for the scrollbar, so the page does not shift when one appears", () => {
    const css = readComponentCss("PageShell");
    expect(selectorsWith(css, "scrollbar-gutter: stable")).toContain("html");
  });
});
