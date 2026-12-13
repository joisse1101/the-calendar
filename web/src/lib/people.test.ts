import { describe, expect, test } from "vitest";
import { colourSlot, initials } from "./people";

describe("people", () => {
  const names = ["alice", "bob", "carol", "jdoe", "jsmith"];

  test("gives a listed name the colour of its place in the order added, repeating after four", () => {
    expect(names.map((name) => colourSlot(name, names))).toEqual([0, 1, 2, 3, 0]);
  });

  test("gives a name that is not listed the same slot every time, within the four colours", () => {
    for (const name of ["testuser", "janedoe"]) {
      expect(colourSlot(name, names)).toBe(colourSlot(name, []));
      expect([0, 1, 2, 3]).toContain(colourSlot(name, names));
    }
    expect(new Set(["a", "b", "c", "d"].map((name) => colourSlot(name, []))).size).toBe(4);
  });

  test("takes initials from the first two words", () => {
    expect(initials("Alice Doe")).toBe("AD");
    expect(initials("  alice  ")).toBe("A");
    expect(initials("Jane Carol Doe")).toBe("JC");
  });
});
