import { describe, expect, test } from "vitest";
import { colourSlot, DEFAULT_PERSON, initials, PEOPLE } from "./people";

describe("people", () => {
  test("lists the four people with a colour slot each, Alice Doe first and default", () => {
    expect(PEOPLE.map((p) => [p.name, p.slot])).toEqual([
      ["Alice Doe", 0],
      ["Bob Smith", 1],
      ["Carol Doe", 2],
      ["Jane Doe", 3],
    ]);
    expect(DEFAULT_PERSON).toBe("Alice Doe");
  });

  test("gives a listed person their own slot", () => {
    for (const person of PEOPLE) expect(colourSlot(person.name)).toBe(person.slot);
  });

  test("gives any other name the same slot every time, within the four colours", () => {
    for (const name of ["alice", "jdoe", "testuser"]) {
      expect(colourSlot(name)).toBe(colourSlot(name));
      expect([0, 1, 2, 3]).toContain(colourSlot(name));
    }
    expect(new Set(["a", "b", "c", "d"].map(colourSlot)).size).toBe(4);
  });

  test("takes initials from the first two words", () => {
    expect(initials("Alice Doe")).toBe("AD");
    expect(initials("  alice  ")).toBe("A");
    expect(initials("Jane Carol Doe")).toBe("JC");
  });
});
