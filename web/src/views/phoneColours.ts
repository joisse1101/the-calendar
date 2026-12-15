/* The colours of the phone grid's dots and bands, split between people with hard edges. */
import type { ColourClass } from "../lib/eventPeople";

/** The colour token behind each colour class. */
export const PEOPLE_COLOURS: Record<ColourClass, string> = {
  p0: "var(--editor-0)",
  p1: "var(--editor-1)",
  p2: "var(--editor-2)",
  p3: "var(--editor-3)",
  "p-all": "var(--brand-accent)",
  "p-many": "var(--muted-ink)",
};

/** Equal parts of `total`, one colour each, as the stops of a gradient. */
export function hardStops(colours: readonly string[], total: number, unit: "deg" | "%"): string {
  const part = total / colours.length;
  return colours.map((colour, index) => `${colour} ${index * part}${unit} ${(index + 1) * part}${unit}`).join(", ");
}
