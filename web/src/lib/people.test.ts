import type { SessionName } from "@calendar/shared";
import { describe, expect, test } from "vitest";
import { colourClassById, colourClassByName, initials } from "./people";

describe("people", () => {
  const names: SessionName[] = [
    { id: 1, name: "alice", isDisabled: false, colour: "teal" },
    { id: 2, name: "bob", isDisabled: false, colour: "slate" },
    { id: 3, name: "carol", isDisabled: true, colour: null },
  ];

  test("looks a stored colour up by name and by id", () => {
    expect(colourClassByName("alice", names)).toBe("person-teal");
    expect(colourClassById(2, names)).toBe("person-slate");
  });

  test("gives a name with no colour the neutral class", () => {
    expect(colourClassByName("carol", names)).toBe("person-none");
    expect(colourClassById(3, names)).toBe("person-none");
  });

  test("gives a name or id that is not listed the neutral class", () => {
    expect(colourClassByName("testuser", names)).toBe("person-none");
    expect(colourClassById(99, names)).toBe("person-none");
  });

  test("takes initials from the first two words", () => {
    expect(initials("Alice Doe")).toBe("AD");
    expect(initials("  alice  ")).toBe("A");
    expect(initials("Jane Carol Doe")).toBe("JC");
  });
});
