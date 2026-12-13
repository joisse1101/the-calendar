import type { Viewport } from "./breakpoints";

/** How a part is hidden: left out of the markup by script, or kept in the markup and hidden by CSS. */
export type HiddenBy = "script" | "css";

export interface VisibilityRow {
  part: string;
  phone: boolean;
  tablet: boolean;
  desktop: boolean;
  /** How the part is hidden where it is not shown; undefined when it shows at every width. */
  hiddenBy?: HiddenBy;
}

/**
 * The "Who sees what" table: which part of the page shows at each width. The board that
 * defines it is not supplied, so this table is assumed and matches what is built. Every
 * part has the same data at every width; only presentation changes.
 */
export const VISIBILITY: readonly VisibilityRow[] = [
  { part: "view selector", phone: true, tablet: true, desktop: true },
  { part: "month grid", phone: false, tablet: true, desktop: true, hiddenBy: "script" },
  { part: "phone day grid and day list", phone: true, tablet: false, desktop: false, hiddenBy: "script" },
  { part: "tab bar", phone: true, tablet: false, desktop: false, hiddenBy: "script" },
  { part: "recent-changes panel", phone: false, tablet: true, desktop: true, hiddenBy: "css" },
  { part: "legend", phone: true, tablet: true, desktop: true },
  { part: "editor badge in month cell", phone: false, tablet: false, desktop: true, hiddenBy: "css" },
  { part: "name indicator", phone: true, tablet: true, desktop: true },
  { part: "admin link (admin devices only)", phone: true, tablet: true, desktop: true },
];

/** True when the part shows at the viewport. */
export function isShown(row: VisibilityRow, viewport: Viewport): boolean {
  return row[viewport];
}
