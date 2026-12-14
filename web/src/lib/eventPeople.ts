/*
 * How a list of people is shown: its colour, its marks and its words. An empty list is
 * Everyone. `names` is every name, disabled ones included, in id order.
 */
import type { SessionName } from "@calendar/shared";
import { firstName, SLOT_COUNT } from "./people";

export type ColourClass = "p0" | "p1" | "p2" | "p3" | "p-all" | "p-many";

export interface PersonMark {
  id: number;
  text: string;
  colourClass: ColourClass;
}

export interface PeopleMarkList {
  /** A group icon stands for the whole list. */
  isEveryone: boolean;
  marks: PersonMark[];
  /** People beyond the marks, shown as "+N". */
  hiddenCount: number;
}

const MARK_LIMIT = 3;
/** Stands in for a name the session does not list yet. */
const UNKNOWN_WORD = "Someone";
const UNKNOWN_MARK = "?";

const SLOT_CLASSES: readonly ColourClass[] = ["p0", "p1", "p2", "p3"];

function personColour(id: number, names: readonly SessionName[]): ColourClass {
  const place = names.findIndex((entry) => entry.id === id);
  return place < 0 ? "p-many" : SLOT_CLASSES[place % SLOT_COUNT];
}

/** The colour of an event: one person's, Everyone's, or the neutral one for several. */
export function peopleColourClass(people: readonly number[], names: readonly SessionName[]): ColourClass {
  if (people.length === 0) return "p-all";
  return people.length === 1 ? personColour(people[0], names) : "p-many";
}

/** One colour per person, or Everyone's alone. */
export function dotColourClasses(people: readonly number[], names: readonly SessionName[]): ColourClass[] {
  if (people.length === 0) return ["p-all"];
  return people.map((id) => personColour(id, names));
}

/**
 * The shortest start of the name that no other name starts with, ignoring case, or the whole
 * name when another name starts with all of it.
 */
function markText(name: string, others: readonly string[]): string {
  const characters = Array.from(name);
  const lowerOthers = others.map((other) => other.toLowerCase());
  const isShared = (length: number) => {
    const prefix = characters.slice(0, length).join("").toLowerCase();
    return lowerOthers.some((other) => other.startsWith(prefix));
  };
  let length = 1;
  while (length < characters.length && isShared(length)) length += 1;
  // A space at the end would not show, so the mark takes the next character too.
  while (length < characters.length && characters[length - 1] === " ") length += 1;
  return characters.slice(0, length).join("");
}

export function peopleMarks(people: readonly number[], names: readonly SessionName[]): PeopleMarkList {
  const marks = people.slice(0, MARK_LIMIT).map((id): PersonMark => {
    const own = names.find((entry) => entry.id === id);
    const others = names.filter((entry) => entry.id !== id).map((entry) => entry.name);
    const text = own ? markText(own.name, others) : UNKNOWN_MARK;
    return { id, text, colourClass: personColour(id, names) };
  });
  return { isEveryone: people.length === 0, marks, hiddenCount: people.length - marks.length };
}

/** One word per person: the first name, or the full name when another name shares it. */
export function peopleWords(people: readonly number[], names: readonly SessionName[]): string[] {
  if (people.length === 0) return ["Everyone"];
  return people.map((id) => {
    const own = names.find((entry) => entry.id === id);
    if (!own) return UNKNOWN_WORD;
    const first = firstName(own.name).toLowerCase();
    const isShared = names.some((entry) => entry.id !== id && firstName(entry.name).toLowerCase() === first);
    return isShared ? own.name : firstName(own.name);
  });
}

export function peopleText(people: readonly number[], names: readonly SessionName[]): string {
  return peopleWords(people, names).join(", ");
}

/** The full names, for the marks' title and accessible name. */
export function peopleFullNames(people: readonly number[], names: readonly SessionName[]): string {
  if (people.length === 0) return "Everyone";
  return people.map((id) => names.find((entry) => entry.id === id)?.name ?? UNKNOWN_WORD).join(", ");
}

function enabledIds(names: readonly SessionName[]): number[] {
  return names.filter((entry) => !entry.isDisabled).map((entry) => entry.id);
}

/** A picked list in the form it is chosen and sent in: exactly every enabled name is Everyone. */
export function pickedPeople(people: readonly number[], names: readonly SessionName[]): number[] {
  const enabled = enabledIds(names);
  const isEveryEnabled = people.length === enabled.length && enabled.every((id) => people.includes(id));
  return isEveryEnabled ? [] : [...people].sort((a, b) => a - b);
}

/** The list after pressing one name. From Everyone, every enabled name counts as picked. */
export function togglePerson(people: readonly number[], id: number, names: readonly SessionName[]): number[] {
  const picked = people.length === 0 ? enabledIds(names) : people;
  const next = picked.includes(id) ? picked.filter((other) => other !== id) : [...picked, id];
  return pickedPeople(next, names);
}

/** A remembered filter against the current names: unknown and disabled ids are dropped. */
export function currentFilter(remembered: readonly number[], names: readonly SessionName[]): number[] {
  const enabled = new Set(enabledIds(names));
  return pickedPeople([...new Set(remembered)].filter((id) => enabled.has(id)), names);
}

/** True when a view filtered to `filter` shows the event: Everyone's always, others by a chosen name. */
export function isShownFor(people: readonly number[], filter: readonly number[]): boolean {
  if (filter.length === 0 || people.length === 0) return true;
  return people.some((id) => filter.includes(id));
}

/** The ids without the disabled names that the event, holding `stored`, did not already have. */
export function withoutNewlyDisabled(
  people: readonly number[],
  stored: readonly number[],
  names: readonly SessionName[],
): number[] {
  const isNewlyDisabled = (id: number) =>
    !stored.includes(id) && names.some((entry) => entry.id === id && entry.isDisabled);
  return people.filter((id) => !isNewlyDisabled(id));
}

/* Widths of the phone grid's dot row, in px, as the design counts them. */
const DOT_WIDTH = 8;
const EVERYONE_DOT_WIDTH = 16;
const DOT_GAP = 4;
const MORE_WIDTH = 16;
const DOT_ROW_WIDTH = 50;

/** How many dots fit a phone day, leaving room for "+N" when some do not. At least one shows. */
export function countFittingDots(isEveryone: readonly boolean[]): number {
  let used = 0;
  for (let index = 0; index < isEveryone.length; index += 1) {
    used += isEveryone[index] ? EVERYONE_DOT_WIDTH : DOT_WIDTH;
    if (index > 0) used += DOT_GAP;
    const reserved = index < isEveryone.length - 1 ? MORE_WIDTH : 0;
    if (used + reserved > DOT_ROW_WIDTH) return Math.max(index, 1);
  }
  return isEveryone.length;
}
