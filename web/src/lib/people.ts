/** How many editor colours the tokens define (--editor-0 and up). */
export const SLOT_COUNT = 4;

/**
 * The colour slot of a name: it follows its place in `names`, the order in which names were added.
 * A name that is not listed, as in an old log entry, always gets the same slot from its characters.
 */
export function colourSlot(name: string, names: readonly string[]): number {
  const place = names.indexOf(name);
  if (place >= 0) return place % SLOT_COUNT;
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
