import type { SessionName } from "@calendar/shared";
import { describe, expect, test } from "vitest";
import {
  countFittingDots,
  currentFilter,
  dotColourClasses,
  isShownFor,
  peopleColourClass,
  peopleFullNames,
  peopleMarks,
  peopleText,
} from "./eventPeople";

const COLOURS = ["blue", "purple", "coral", "lime", "pink"] as const;

function named(...list: string[]): SessionName[] {
  return list.map((name, index) => ({ id: index + 1, name, isDisabled: false, colour: COLOURS[index % COLOURS.length] }));
}

const FIVE = named("alice", "bob", "carol", "dave", "erin");

function markTexts(people: number[], names: SessionName[]): string[] {
  return peopleMarks(people, names).marks.map((mark) => mark.text);
}

describe("peopleColourClass", () => {
  test("gives one person their stored colour", () => {
    expect(FIVE.map((entry) => peopleColourClass([entry.id], FIVE))).toEqual([
      "person-blue", "person-purple", "person-coral", "person-lime", "person-pink",
    ]);
    const recoloured = FIVE.map((entry) => (entry.id === 1 ? { ...entry, colour: "slate" as const } : entry));
    expect(peopleColourClass([1], recoloured)).toBe("person-slate");
  });

  test("gives a listed person with no colour the neutral colour", () => {
    const names: SessionName[] = [{ id: 1, name: "alice", isDisabled: false, colour: null }];
    expect(peopleColourClass([1], names)).toBe("person-none");
    expect(dotColourClasses([1], names)).toEqual(["person-none"]);
  });

  test("gives Everyone, several people and an unknown id their own colours", () => {
    expect(peopleColourClass([], FIVE)).toBe("p-all");
    expect(peopleColourClass([1, 2], FIVE)).toBe("p-many");
    expect(peopleColourClass([99], FIVE)).toBe("p-many");
  });

  test("gives each person of a shared event their own dot colour", () => {
    expect(dotColourClasses([2, 3], FIVE)).toEqual(["person-purple", "person-coral"]);
    expect(dotColourClasses([], FIVE)).toEqual(["p-all"]);
  });
});

describe("people filter", () => {
  test("shows everything for Everyone, else Everyone's events and those naming a chosen person", () => {
    expect(isShownFor([2], [])).toBe(true);
    expect(isShownFor([], [2])).toBe(true);
    expect(isShownFor([1, 2], [2])).toBe(true);
    expect(isShownFor([1], [2])).toBe(false);
  });

  test("drops unknown, disabled and repeated ids from a remembered filter", () => {
    const names = FIVE.map((entry) => (entry.id === 2 ? { ...entry, isDisabled: true } : entry));
    expect(currentFilter([3, 3, 2, 99, 1], names)).toEqual([1, 3]);
    expect(currentFilter([1, 3, 4, 5], names)).toEqual([]);
    expect(currentFilter([2], names)).toEqual([]);
  });
});

describe("peopleMarks", () => {
  test("stands a group icon for Everyone", () => {
    expect(peopleMarks([], FIVE)).toEqual({ isEveryone: true, marks: [], hiddenCount: 0 });
  });

  test("marks up to three people and counts the rest", () => {
    const list = peopleMarks([1, 2, 3, 4], FIVE);
    expect(list.marks.map((mark) => [mark.text, mark.colourClass])).toEqual([["a", "person-blue"], ["b", "person-purple"], ["c", "person-coral"]]);
    expect(list.hiddenCount).toBe(1);
  });

  test("lengthens matching first letters until they differ, ignoring case", () => {
    expect(markTexts([1, 2], named("Jane", "John"))).toEqual(["Ja", "Jo"]);
    expect(markTexts([1, 2], named("jane", "John"))).toEqual(["ja", "Jo"]);
  });

  test("writes a name in full when another starts with it, and never ends on a space", () => {
    expect(markTexts([1, 2], named("Jane", "Jane Doe"))).toEqual(["Jane", "Jane D"]);
  });

  test("counts disabled names when telling marks apart", () => {
    const names: SessionName[] = [
      { id: 1, name: "Jane", isDisabled: false, colour: null },
      { id: 2, name: "John", isDisabled: true, colour: null },
    ];
    expect(markTexts([1], names)).toEqual(["Ja"]);
  });

  test("marks an unknown id with a question mark", () => {
    expect(markTexts([99], FIVE)).toEqual(["?"]);
  });
});

describe("words", () => {
  test("says Everyone for an empty list and first names otherwise", () => {
    const names = named("Alice Doe", "Bob Smith");
    expect(peopleText([], names)).toBe("Everyone");
    expect(peopleText([1, 2], names)).toBe("Alice, Bob");
    expect(peopleFullNames([1, 2], names)).toBe("Alice Doe, Bob Smith");
    expect(peopleFullNames([], names)).toBe("Everyone");
  });

  test("writes names that share a first name in full", () => {
    const names = named("Jane Doe", "jane Smith", "Bob Smith");
    expect(peopleText([1, 2, 3], names)).toBe("Jane Doe, jane Smith, Bob");
  });

  test("says Someone for an unknown id", () => {
    expect(peopleText([1, 99], FIVE)).toBe("alice, Someone");
    expect(peopleFullNames([99], FIVE)).toBe("Someone");
  });
});

describe("countFittingDots", () => {
  test("shows every dot that fits", () => {
    expect(countFittingDots([])).toBe(0);
    expect(countFittingDots([false, false, false, false])).toBe(4);
  });

  test("leaves room for the count when some do not fit", () => {
    expect(countFittingDots([false, false, false, false, false])).toBe(3);
    expect(countFittingDots([true, true, true])).toBe(1);
  });
});
