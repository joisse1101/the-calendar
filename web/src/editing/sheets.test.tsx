import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeAll, beforeEach, describe, expect, test, vi } from "vitest";
import { createMockServer } from "../api/mockServer";
import { CalendarApp } from "./CalendarApp";
import { EditorPicker } from "./EditorPicker";
import { setViewportWidth } from "../test/mockViewport";

beforeAll(() => {
  HTMLDialogElement.prototype.showModal = function showModal(this: HTMLDialogElement) {
    this.setAttribute("open", "");
  };
  HTMLDialogElement.prototype.close = function close(this: HTMLDialogElement) {
    this.removeAttribute("open");
  };
});

beforeEach(() => {
  window.history.replaceState(null, "", "/");
  const server = createMockServer([
    { title: "Standup", category: "meeting", start: new Date(2030, 2, 4, 9).toISOString(), end: new Date(2030, 2, 4, 10).toISOString() },
  ]);
  vi.stubGlobal("fetch", server.fetch);
});

afterEach(() => {
  vi.unstubAllGlobals();
  setViewportWidth(1280);
});

describe("Editing as at phone width", () => {
  test("opens as a bottom sheet, closes with Cancel and Escape, and returns focus", async () => {
    setViewportWidth(390);
    render(<EditorPicker />);
    const toggle = screen.getByRole("button", { name: /Editing as/ });
    await userEvent.click(toggle);
    const sheet = screen.getByRole("dialog", { name: "Who is editing?" });
    expect(sheet).toHaveAttribute("aria-modal", "true");
    expect(sheet.closest(".sheet")).not.toBeNull();
    expect(within(sheet).getByText("Everything you change is saved under this name.")).toBeInTheDocument();
    expect(within(sheet).getByRole("textbox", { name: "Another name" })).toBeInTheDocument();
    expect(within(sheet).queryByRole("button", { name: "Close" })).toBeNull();
    await userEvent.click(within(sheet).getByRole("button", { name: "Cancel" }));
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(toggle).toHaveFocus();

    await userEvent.click(toggle);
    await userEvent.keyboard("{Escape}");
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(toggle).toHaveFocus();
  });

  test("at desktop width it is still the popover, not a sheet", async () => {
    setViewportWidth(1280);
    render(<EditorPicker />);
    await userEvent.click(screen.getByRole("button", { name: /Editing as/ }));
    const dialog = screen.getByRole("dialog", { name: "Choose who is editing" });
    expect(dialog.closest(".sheet")).toBeNull();
    expect(dialog).toHaveClass("editor-picker__menu");
  });
});

describe("event form at phone width", () => {
  test("opens as a bottom sheet from the add control, and closing returns focus to it", async () => {
    setViewportWidth(390);
    render(<CalendarApp initialDate={new Date(2030, 2, 4)} initialView="month" />);
    const add = await screen.findByRole("button", { name: "Add event on 4 Mar" });
    await userEvent.click(add);
    const sheet = screen.getByRole("dialog", { name: "New event" });
    expect(sheet.closest(".sheet")).not.toBeNull();
    expect(sheet.tagName).not.toBe("DIALOG");
    await userEvent.click(within(sheet).getByRole("button", { name: "Cancel" }));
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(add).toHaveFocus();

    await userEvent.click(add);
    // Cancel is the only close control in the sheet.
    expect(within(screen.getByRole("dialog", { name: "New event" })).queryByRole("button", { name: "Close" })).toBeNull();
    await userEvent.keyboard("{Escape}");
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(add).toHaveFocus();
  });

  test("tapping an event opens the edit form as a sheet", async () => {
    setViewportWidth(390);
    render(<CalendarApp initialDate={new Date(2030, 2, 4)} initialView="month" />);
    await userEvent.click(await screen.findByRole("button", { name: /Standup/ }));
    const sheet = screen.getByRole("dialog", { name: "Edit event" });
    expect(sheet.closest(".sheet")).not.toBeNull();
    expect(within(sheet).getByRole("button", { name: "Delete" })).toHaveTextContent(/^Delete$/);
  });

  test("at desktop width the form is still the native dialog", async () => {
    setViewportWidth(1280);
    render(<CalendarApp initialDate={new Date(2030, 2, 4)} initialView="month" />);
    await userEvent.click(await screen.findByRole("button", { name: "Add event" }));
    const dialog = screen.getByRole("dialog", { name: "New event" });
    expect(dialog.tagName).toBe("DIALOG");
    expect(dialog.closest(".sheet")).toBeNull();
  });
});
