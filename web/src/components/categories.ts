export const CATEGORIES = [
  { id: "meeting", label: "Meeting" },
  { id: "task", label: "Task" },
  { id: "holiday", label: "Holiday" },
  { id: "personal", label: "Personal" },
] as const;

export type CategoryId = (typeof CATEGORIES)[number]["id"];

export function categoryLabel(id: CategoryId): string {
  const found = CATEGORIES.find((c) => c.id === id);
  if (!found) throw new Error(`unknown category: ${id}`);
  return found.label;
}
