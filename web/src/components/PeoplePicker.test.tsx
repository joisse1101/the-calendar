import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { describe, expect, test } from "vitest";
import type { Session } from "../session/SessionContext";
import { TEST_SESSION, TestSession } from "../test/session";
import { PeoplePicker } from "./PeoplePicker";

const WITH_DISABLED: Session = {
  ...TEST_SESSION,
  names: [...TEST_SESSION.names, { id: 4, name: "Jane Doe", isDisabled: true, colour: null }],
};

interface HarnessProps {
  initial?: number[];
  alsoOffered?: number[];
}

/** The picker with its own choice, which the test reads from the output. */
function Harness({ initial = [], alsoOffered }: HarnessProps) {
  const [people, setPeople] = useState(initial);
  return (
    <>
      <PeoplePicker label="Who is it for" value={people} onChange={setPeople} alsoOffered={alsoOffered} />
      <output>{JSON.stringify(people)}</output>
    </>
  );
}

function renderPicker(props: HarnessProps = {}, session: Session = TEST_SESSION) {
  render(
    <TestSession session={session}>
      <Harness {...props} />
    </TestSession>,
  );
}

const group = () => screen.getByRole("group", { name: "Who is it for" });
const toggle = (name: string) => within(group()).getByRole("button", { name });
const chosen = () => screen.getByRole("status").textContent;
const pressedNames = () =>
  within(group())
    .getAllByRole("button", { pressed: true })
    .map((button) => button.textContent);

describe("PeoplePicker", () => {
  test("colours each name's toggle by its stored colour, neutral when it has none", () => {
    renderPicker({ alsoOffered: [4] }, WITH_DISABLED);
    expect(toggle("alice")).toHaveClass("person-blue");
    expect(toggle("bob")).toHaveClass("person-purple");
    expect(within(group()).getByRole("button", { name: /Jane/ })).toHaveClass("person-none");
  });

  test("offers Everyone, Just me and each enabled name as text", () => {
    renderPicker({}, WITH_DISABLED);
    const buttons = within(group()).getAllByRole("button");
    expect(buttons).toHaveLength(5);
    for (const name of ["Everyone", "Just me", "alice", "bob", "carol"]) expect(toggle(name)).toHaveTextContent(name);
  });

  test("shows every enabled name as selected while Everyone is chosen", () => {
    renderPicker();
    expect(pressedNames()).toEqual(["Everyone", "aalice", "bbob", "ccarol"]);
  });

  test("keeps the other names when a name is pressed from Everyone", async () => {
    renderPicker();
    await userEvent.click(toggle("bob"));
    expect(chosen()).toBe("[1,3]");
    expect(toggle("bob")).toHaveAttribute("aria-pressed", "false");
    expect(toggle("Everyone")).toHaveAttribute("aria-pressed", "false");
    expect(toggle("alice")).toHaveAttribute("aria-pressed", "true");
  });

  test("chooses Everyone when the last name is removed", async () => {
    renderPicker({ initial: [2] });
    await userEvent.click(toggle("bob"));
    expect(chosen()).toBe("[]");
    expect(toggle("Everyone")).toHaveAttribute("aria-pressed", "true");
  });

  test("chooses Everyone when every enabled name is selected", async () => {
    renderPicker({ initial: [1, 2] });
    await userEvent.click(toggle("carol"));
    expect(chosen()).toBe("[]");
  });

  test("selects only this device's name with Just me", async () => {
    renderPicker();
    await userEvent.click(toggle("Just me"));
    expect(chosen()).toBe("[1]");
    expect(pressedNames()).toEqual(["Just me", "aalice"]);
  });

  test("returns to Everyone when Everyone is pressed", async () => {
    renderPicker({ initial: [2] });
    await userEvent.click(toggle("Everyone"));
    expect(chosen()).toBe("[]");
  });

  test("offers a disabled name the event already has, and lets it be removed", async () => {
    renderPicker({ initial: [2, 4], alsoOffered: [2, 4] }, WITH_DISABLED);
    expect(toggle("Jane")).toHaveAttribute("aria-pressed", "true");
    await userEvent.click(toggle("Jane"));
    expect(chosen()).toBe("[2]");
    expect(toggle("Jane")).toHaveAttribute("aria-pressed", "false");
  });

  test("leaves a disabled name unpressed while Everyone is chosen", () => {
    renderPicker({ alsoOffered: [4] }, WITH_DISABLED);
    expect(toggle("Jane")).toHaveAttribute("aria-pressed", "false");
  });

  test("shows an id the session does not know as Someone", () => {
    renderPicker({ initial: [9], alsoOffered: [9] });
    expect(toggle("Someone")).toHaveAttribute("aria-pressed", "true");
  });
});
