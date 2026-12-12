import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, test } from "vitest";
import { getEditorName, resetEditorNameMemory } from "../lib/editor";
import { DEFAULT_PERSON, PEOPLE } from "../lib/people";
import { EditorPicker } from "./EditorPicker";

beforeEach(() => {
  window.localStorage.clear();
  resetEditorNameMemory();
});

function toggle() {
  return screen.getByRole("button", { name: /^Editing as / });
}

function menu() {
  return screen.getByRole("dialog", { name: "Choose who is editing" });
}

async function useAnotherName(user: ReturnType<typeof userEvent.setup>, text: string) {
  const field = screen.getByLabelText("Another name");
  await user.clear(field);
  if (text !== "") await user.type(field, text);
  await user.click(screen.getByRole("button", { name: "Use this name" }));
}

describe("EditorPicker", () => {
  test("shows the closed control with the default name and no menu", () => {
    render(<EditorPicker />);

    expect(toggle()).toHaveAccessibleName(`Editing as ${DEFAULT_PERSON}`);
    expect(toggle()).toHaveTextContent(DEFAULT_PERSON);
    expect(toggle().getAttribute("aria-expanded")).toBe("false");
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  test("opens a menu with the people, the current one marked, and another-name field", async () => {
    const user = userEvent.setup();
    render(<EditorPicker />);

    await user.click(toggle());

    expect(menu()).toHaveTextContent("Everything you change is saved under this name.");
    for (const person of PEOPLE) {
      const row = within(menu()).getByRole("button", { name: person.name });
      expect(row).toHaveAttribute("aria-pressed", String(person.name === DEFAULT_PERSON));
    }
    expect(within(menu()).getByLabelText("Another name")).toBeTruthy();
    expect(toggle().getAttribute("aria-expanded")).toBe("true");
  });

  test("picking a person closes the menu, shows the name and returns focus", async () => {
    const user = userEvent.setup();
    render(<EditorPicker />);

    await user.click(toggle());
    await user.click(within(menu()).getByRole("button", { name: "Bob Smith" }));

    expect(screen.queryByRole("dialog")).toBeNull();
    expect(toggle()).toHaveAccessibleName("Editing as Bob Smith");
    expect(toggle()).toHaveFocus();
    expect(getEditorName()).toBe("Bob Smith");
  });

  test("another name closes the menu, shows the trimmed name and stores it", async () => {
    const user = userEvent.setup();
    render(<EditorPicker />);

    await user.click(toggle());
    await useAnotherName(user, "  alice  ");

    expect(screen.queryByRole("dialog")).toBeNull();
    expect(toggle()).toHaveAccessibleName("Editing as alice");
    expect(getEditorName()).toBe("alice");
  });

  test("Escape closes the menu, keeps the current name and returns focus to the control", async () => {
    const user = userEvent.setup();
    render(<EditorPicker />);

    await user.click(toggle());
    await user.type(screen.getByLabelText("Another name"), "zed");
    await user.keyboard("{Escape}");

    expect(screen.queryByRole("dialog")).toBeNull();
    expect(toggle()).toHaveFocus();
    expect(getEditorName()).toBe(DEFAULT_PERSON);
  });

  test("a press outside closes the menu and returns focus to the control", async () => {
    const user = userEvent.setup();
    render(
      <>
        <p>elsewhere</p>
        <EditorPicker />
      </>,
    );

    await user.click(toggle());
    await user.click(screen.getByText("elsewhere"));

    expect(screen.queryByRole("dialog")).toBeNull();
    expect(toggle()).toHaveFocus();
  });

  test("a press on another control closes the menu and leaves focus there", async () => {
    const user = userEvent.setup();
    render(
      <>
        <button type="button">other</button>
        <EditorPicker />
      </>,
    );

    await user.click(toggle());
    await user.click(screen.getByRole("button", { name: "other" }));

    expect(screen.queryByRole("dialog")).toBeNull();
    expect(screen.getByRole("button", { name: "other" })).toHaveFocus();
  });

  test("an over-long name shows an error, keeps the menu open and stores nothing", async () => {
    const user = userEvent.setup();
    render(<EditorPicker />);

    await user.click(toggle());
    await useAnotherName(user, "a".repeat(61));

    expect(screen.getByRole("alert").textContent).toBe("Use at most 60 characters.");
    expect(menu()).toBeTruthy();
    expect(getEditorName()).toBe(DEFAULT_PERSON);
  });

  test("an empty name shows an error and stores nothing", async () => {
    const user = userEvent.setup();
    render(<EditorPicker />);

    await user.click(toggle());
    await useAnotherName(user, "");

    expect(screen.getByRole("alert").textContent).toBe("Enter a name.");
    expect(getEditorName()).toBe(DEFAULT_PERSON);
  });

  test("a new mount shows the remembered name (reload)", async () => {
    const user = userEvent.setup();
    const first = render(<EditorPicker />);
    await user.click(toggle());
    await useAnotherName(user, "bob");
    first.unmount();

    render(<EditorPicker />);

    expect(toggle()).toHaveAccessibleName("Editing as bob");
  });
});
