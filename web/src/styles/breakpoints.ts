/**
 * Viewport breakpoints, the one place that holds them. CSS media queries cannot read
 * custom properties, so they are constants here; the style test checks that every
 * width in a stylesheet's @media condition is one of these edges.
 */
export const PHONE_MAX = 639;
export const TABLET_MIN = 640;
export const TABLET_MAX = 1023;
export const DESKTOP_MIN = 1024;

/** Minimum tap target size, in px; must equal --tap in tokens.css at the 16 px root size. */
export const TARGET_MIN_PX = 44;

export type Viewport = "phone" | "tablet" | "desktop";

/** The media query text for each viewport. */
export const VIEWPORT_QUERIES: Record<Viewport, string> = {
  phone: `(max-width: ${PHONE_MAX}px)`,
  tablet: `(min-width: ${TABLET_MIN}px) and (max-width: ${TABLET_MAX}px)`,
  desktop: `(min-width: ${DESKTOP_MIN}px)`,
};

/** The viewport name for a width in px. */
export function viewportFor(width: number): Viewport {
  if (width <= PHONE_MAX) return "phone";
  if (width <= TABLET_MAX) return "tablet";
  return "desktop";
}
