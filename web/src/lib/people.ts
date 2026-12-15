import type { SessionName } from "@calendar/shared";

/** The class of a stored colour, or the neutral one for a null colour. */
export function personClass(colour: SessionName["colour"] | undefined): `person-${string}` {
  return `person-${colour ?? "none"}` as `person-${string}`;
}

/** The colour class of a name, or the neutral one when the name is not listed or has no colour. */
export function colourClassByName(name: string, names: readonly SessionName[]): `person-${string}` {
  return personClass(names.find((entry) => entry.name === name)?.colour);
}

/** The colour class of a name id, or the neutral one when the id is not listed or has no colour. */
export function colourClassById(id: number, names: readonly SessionName[]): `person-${string}` {
  return personClass(names.find((entry) => entry.id === id)?.colour);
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
