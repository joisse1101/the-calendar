import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

/** Test helper: the text of a component stylesheet that sits next to this file. */
export function readComponentCss(name: string): string {
  return readFileSync(join(dirname(fileURLToPath(import.meta.url)), `${name}.css`), "utf8");
}

/** Test helper: true when the coarse-pointer media block sets both target-min rules for the selector. */
export function hasCoarseTarget(css: string, selector: string): boolean {
  const media = css.slice(css.indexOf("@media (pointer: coarse)"));
  const start = media.indexOf(selector);
  if (start < 0) return false;
  const block = media.slice(start, media.indexOf("}", start));
  return block.includes("min-height: var(--target-min)") && block.includes("min-width: var(--target-min)");
}

/** Test helper: the source of the contrast test, which lists the token pairs that are checked. */
export function readContrastTestSource(): string {
  return readFileSync(join(dirname(fileURLToPath(import.meta.url)), "..", "styles", "contrast.test.ts"), "utf8");
}
