import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeAll, beforeEach, describe, expect, test, vi } from "vitest";
import { createMockServer } from "../api/mockServer";
import { CalendarApp } from "./CalendarApp";
import { setViewportWidth } from "../test/mockViewport";
import { TestSession } from "../test/session";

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
    { title: "Standup", start: new Date(2030, 2, 4, 9).toISOString(), end: new Date(2030, 2, 4, 10).toISOString() },
  ]);
  vi.stubGlobal("fetch", server.fetch);
});

afterEach(() => {
  vi.unstubAllGlobals();
  setViewportWidth(1280);
});

describe("event form at phone width", () => {
  test("opens as a bottom sheet from the add control, and closing returns focus to it", async () => {
    setViewportWidth(390);
    render(<CalendarApp initialDate={new Date(2030, 2, 4)} initialView="month" />, { wrapper: TestSession });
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
    render(<CalendarApp initialDate={new Date(2030, 2, 4)} initialView="month" />, { wrapper: TestSession });
    await userEvent.click(await screen.findByRole("button", { name: /Standup/ }));
    const sheet = screen.getByRole("dialog", { name: "Edit event" });
    expect(sheet.closest(".sheet")).not.toBeNull();
    expect(within(sheet).getByRole("group", { name: "Who is it for" })).toBeInTheDocument();
    expect(within(sheet).getByRole("button", { name: "Delete" })).toHaveTextContent(/^Delete$/);
    expect(within(sheet).getByLabelText("Starts")).toHaveValue("09:00");
    expect(within(sheet).getByLabelText("Ends (optional)")).toHaveValue("10:00");
  });

  test("the sheet clears an end time and keeps the focus on the field", async () => {
    setViewportWidth(390);
    render(<CalendarApp initialDate={new Date(2030, 2, 4)} initialView="month" />, { wrapper: TestSession });
    await userEvent.click(await screen.findByRole("button", { name: /Standup/ }));
    const sheet = screen.getByRole("dialog", { name: "Edit event" });
    await userEvent.click(within(sheet).getByRole("button", { name: "Clear end time" }));
    expect(within(sheet).getByLabelText("Ends (optional)")).toHaveValue("");
    expect(within(sheet).getByLabelText("Ends (optional)")).toHaveFocus();
  });

  test("a series opens in the sheet with its choice first and the repeat fields after the times", async () => {
    setViewportWidth(390);
    const series = createMockServer([
      {
        title: "Choir",
        start: new Date(2030, 2, 4, 18).toISOString(),
        end: null,
        timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
        repeat: { freq: "week", every: 1, days: [0], monthBy: "date", ends: "never" },
      },
    ]);
    vi.stubGlobal("fetch", series.fetch);
    render(<CalendarApp initialDate={new Date(2030, 2, 4)} initialView="month" />, { wrapper: TestSession });
    await userEvent.click(await screen.findByRole("button", { name: /Choir/ }));
    const sheet = screen.getByRole("dialog", { name: "Edit event" });
    expect(sheet.closest(".sheet")).not.toBeNull();
    expect(within(sheet).getByRole("radiogroup", { name: "This event repeats. Change or delete" })).toBeInTheDocument();
    expect(within(sheet).queryByRole("combobox", { name: "Repeats" })).toBeNull();

    await userEvent.click(within(sheet).getByRole("radio", { name: "All events" }));
    const repeats = within(sheet).getByRole("combobox", { name: "Repeats" });
    const people = within(sheet).getByRole("group", { name: "Who is it for" });
    expect(within(sheet).getByLabelText("Ends (optional)").compareDocumentPosition(repeats)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
    expect(repeats.compareDocumentPosition(people)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
    await userEvent.selectOptions(repeats, "Custom…");
    expect(within(sheet).getByLabelText("Repeat every")).toBeInTheDocument();
    expect(within(sheet).getByRole("button", { name: "Monday" })).toHaveAttribute("aria-pressed", "true");
  });

  test("at desktop width the form is still the native dialog", async () => {
    setViewportWidth(1280);
    render(<CalendarApp initialDate={new Date(2030, 2, 4)} initialView="month" />, { wrapper: TestSession });
    await userEvent.click(await screen.findByRole("button", { name: "Add event" }));
    const dialog = screen.getByRole("dialog", { name: "New event" });
    expect(dialog.tagName).toBe("DIALOG");
    expect(dialog.closest(".sheet")).toBeNull();
  });
});
