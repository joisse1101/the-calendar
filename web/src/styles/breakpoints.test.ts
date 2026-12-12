import { readdirSync, readFileSync, statSync } from "node:fs";
import { dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, test } from "vitest";
import { DESKTOP_MIN, PHONE_MAX, TABLET_MAX, TABLET_MIN, TARGET_MIN_PX, viewportFor } from "./breakpoints";
import { readTokens } from "./tokens-parse";

const srcRoot = join(dirname(fileURLToPath(import.meta.url)), "..");

function cssFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) return cssFiles(p);
    return p.endsWith(".css") ? [p] : [];
  });
}

describe("breakpoints", () => {
  test("phone, tablet and desktop edges", () => {
    expect([PHONE_MAX, TABLET_MIN, TABLET_MAX, DESKTOP_MIN]).toEqual([599, 600, 1023, 1024]);
    expect(viewportFor(320)).toBe("phone");
    expect(viewportFor(390)).toBe("phone");
    expect(viewportFor(599)).toBe("phone");
    expect(viewportFor(600)).toBe("tablet");
    expect(viewportFor(768)).toBe("tablet");
    expect(viewportFor(1023)).toBe("tablet");
    expect(viewportFor(1024)).toBe("desktop");
    expect(viewportFor(1280)).toBe("desktop");
  });

  test("the tap-target size matches the --target-min token (44 px)", () => {
    expect(TARGET_MIN_PX).toBe(44);
    expect(readTokens().light["--target-min"]).toBe(`${TARGET_MIN_PX}px`);
  });

  test("every px width in a stylesheet @media condition is a breakpoint edge", () => {
    const edges = new Set([PHONE_MAX, TABLET_MIN, TABLET_MAX, DESKTOP_MIN]);
    for (const f of cssFiles(srcRoot)) {
      const css = readFileSync(f, "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
      for (const m of css.matchAll(/@media([^{]*)\{/g)) {
        for (const n of m[1].matchAll(/(\d*\.?\d+)px/g)) {
          expect(edges.has(Number(n[1])), `${relative(srcRoot, f)}: ${m[0]}`).toBe(true);
        }
      }
    }
  });
});
