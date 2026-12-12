import { describe, expect, test } from "vitest";
import { hasCoarseTarget, readComponentCss } from "./cssRules";

const INTERACTIVE_COMPONENTS: Array<[stylesheet: string, selector: string]> = [
  ["Button", ".button"],
  ["ViewSelector", ".view-selector__option"],
  ["Switch", ".switch"],
  ["ThemeToggle", ".theme-toggle"],
  ["ConfirmDialog", ".confirm-dialog__button"],
  ["PageShell", ".editing-as"],
];

describe("tap targets on touch devices", () => {
  test.each(INTERACTIVE_COMPONENTS)("%s sets the 44 px minimum under the coarse pointer for %s", (stylesheet, selector) => {
    expect(hasCoarseTarget(readComponentCss(stylesheet), selector)).toBe(true);
  });
});
