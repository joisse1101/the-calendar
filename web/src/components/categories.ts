export const CATEGORIES = [
  { id: "work", label: "Work" },
  { id: "social", label: "Social" },
  { id: "home", label: "Home" },
  { id: "travel", label: "Travel" },
  { id: "other", label: "Other" },
] as const;

export type CategoryId = (typeof CATEGORIES)[number]["id"];

/** The category whose style a stored value takes: its own when known, else "other". */
export function categoryStyle(category: string): CategoryId {
  return CATEGORIES.find((c) => c.id === category)?.id ?? "other";
}

/** The name shown and announced: the label of a known category, else the stored text. */
export function categoryLabel(category: string): string {
  return CATEGORIES.find((c) => c.id === category)?.label ?? category;
}
