import { DEFAULT_EDITOR } from "@calendar/shared";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, test } from "vitest";
import { getEditorName, resetEditorNameMemory } from "../lib/editor";
import { EditorPicker } from "./EditorPicker";

beforeEach(() => {
  window.localStorage.clear();
  resetEditorNameMemory();
});

function toggle() {
  return screen.getByRole("button", { name: /^Editing as:/ });
}

describe("EditorPicker", () => {
  test("shows the closed control with the fallback name and no menu", () => {
    render(<EditorPicker />);

    expect(toggle().textContent).toBe(`Editing as: ${DEFAULT_EDITOR}`);
    expect(toggle().getAttribute("aria-expanded")).toBe("false");
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  test("opens a menu with a name field and the label-only text", async () => {
    const user = userEvent.setup();
    render(<EditorPicker />);

    await user.click(toggle());

    expect(screen.getByRole("dialog", { name: "Editing as" })).toBeTruthy();
    expect(screen.getByLabelText("Your name")).toBeTruthy();
    expect(screen.getByText(/label only/)).toBeTruthy();
    expect(screen.getByText(/does not prove who someone is/)).toBeTruthy();
    expect(toggle().getAttribute("aria-expanded")).toBe("true");
  });

  test("picking a name closes the menu, shows the trimmed name and stores it", async () => {
    const user = userEvent.setup();
    render(<EditorPicker />);

    await user.click(toggle());
    const field = screen.getByLabelText("Your name");
    await user.clear(field);
    await user.type(field, "  alice  ");
    await user.click(screen.getByRole("button", { name: "Use this name" }));

    expect(screen.queryByRole("dialog")).toBeNull();
    expect(toggle().textContent).toBe("Editing as: alice");
    expect(getEditorName()).toBe("alice");
  });

  test("Escape closes the menu, keeps the current name and returns focus to the control", async () => {
    const user = userEvent.setup();
    render(<EditorPicker />);

    await user.click(toggle());
    await user.type(screen.getByLabelText("Your name"), "zed");
    await user.keyboard("{Escape}");

    expect(screen.queryByRole("dialog")).toBeNull();
    expect(toggle().textContent).toBe(`Editing as: ${DEFAULT_EDITOR}`);
    expect(document.activeElement).toBe(toggle());
    expect(getEditorName()).toBe(DEFAULT_EDITOR);
  });

  test("the Close button closes the menu without changing the name", async () => {
    const user = userEvent.setup();
    render(<EditorPicker />);

    await user.click(toggle());
    await user.click(screen.getByRole("button", { name: "Close" }));

    expect(screen.queryByRole("dialog")).toBeNull();
    expect(toggle().textContent).toBe(`Editing as: ${DEFAULT_EDITOR}`);
  });

  test("a click outside closes the menu", async () => {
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
  });

  test("an over-long name shows an error, keeps the menu open and stores nothing", async () => {
    const user = userEvent.setup();
    render(<EditorPicker />);

    await user.click(toggle());
    const field = screen.getByLabelText("Your name");
    await user.clear(field);
    await user.type(field, "a".repeat(61));
    await user.click(screen.getByRole("button", { name: "Use this name" }));

    expect(screen.getByRole("alert").textContent).toBe("Use at most 60 characters.");
    expect(screen.getByRole("dialog")).toBeTruthy();
    expect(getEditorName()).toBe(DEFAULT_EDITOR);
  });

  test("an empty name shows an error and stores nothing", async () => {
    const user = userEvent.setup();
    render(<EditorPicker />);

    await user.click(toggle());
    await user.clear(screen.getByLabelText("Your name"));
    await user.click(screen.getByRole("button", { name: "Use this name" }));

    expect(screen.getByRole("alert").textContent).toBe("Enter a name.");
    expect(getEditorName()).toBe(DEFAULT_EDITOR);
  });

  test("a new mount shows the remembered name (reload)", async () => {
    const user = userEvent.setup();
    const first = render(<EditorPicker />);
    await user.click(toggle());
    const field = screen.getByLabelText("Your name");
    await user.clear(field);
    await user.type(field, "bob");
    await user.click(screen.getByRole("button", { name: "Use this name" }));
    first.unmount();

    render(<EditorPicker />);

    expect(toggle().textContent).toBe("Editing as: bob");
  });
});
