/** The people on the design's boards, each with a fixed colour slot. */
export const PEOPLE = [
  { name: "Alice Doe", slot: 0 },
  { name: "Bob Smith", slot: 1 },
  { name: "Carol Doe", slot: 2 },
  { name: "Jane Doe", slot: 3 },
] as const;

/** The name used until the visitor chooses one. */
export const DEFAULT_PERSON = PEOPLE[0].name;

/** How many editor colours the tokens define (--editor-0 and up). */
const SLOT_COUNT = 4;

/** A listed person's own colour slot; any other name always gets the same slot from its characters. */
export function colourSlot(name: string): number {
  const person = PEOPLE.find((p) => p.name === name);
  if (person) return person.slot;
  let hash = 0;
  for (const character of name) hash = (hash * 31 + character.codePointAt(0)!) >>> 0;
  return hash % SLOT_COUNT;
}

/** The first word of a name. */
export function firstName(name: string): string {
  return name.trim().split(/\s+/)[0];
}

/** The first letters of the first two words, in capitals. */
export function initials(name: string): string {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((word) => Array.from(word)[0] ?? "")
    .join("")
    .toUpperCase();
}
