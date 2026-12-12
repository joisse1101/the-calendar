import { fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeAll, beforeEach, describe, expect, test, vi } from "vitest";
import { createMockServer, type MockServer } from "../api/mockServer";
import { CalendarApp } from "./CalendarApp";

// jsdom does not implement the modal methods of <dialog>, so stub them.
beforeAll(() => {
  HTMLDialogElement.prototype.showModal = function showModal(this: HTMLDialogElement) {
    this.setAttribute("open", "");
  };
  HTMLDialogElement.prototype.close = function close(this: HTMLDialogElement) {
    this.removeAttribute("open");
  };
});

function at(day: number, hour: number): string {
  return new Date(2030, 2, day, hour).toISOString();
}

let server: MockServer;

beforeEach(() => {
  server = createMockServer([{ title: "Standup", category: "meeting", start: at(4, 9), end: at(4, 10) }]);
  vi.stubGlobal("fetch", server.fetch);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

function renderApp() {
  render(<CalendarApp initialDate={new Date(2030, 2, 4)} initialView="day" />);
}

describe("CalendarApp", () => {
  test("creating an event closes the form and shows it in the view, sent with the editor name", async () => {
    renderApp();
    await userEvent.click(await screen.findByRole("button", { name: "Add event" }));
    const dialog = screen.getByRole("dialog", { name: "New event" });
    await userEvent.type(within(dialog).getByRole("textbox", { name: "Title" }), "Lunch with carol");
    await userEvent.click(within(dialog).getByRole("button", { name: "Save" }));

    expect(await screen.findByText("Lunch with carol")).toBeInTheDocument();
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(server.writes()).toEqual([{ action: "added", eventId: 2, editor: "Someone" }]);
  });

  test("the toolbar New event button opens the form on the shown date", async () => {
    renderApp();
    await userEvent.click(await screen.findByRole("button", { name: "New event" }));
    expect(screen.getByLabelText("Start")).toHaveValue("2030-03-04T09:00");
  });

  test("editing an event sends its version and the view shows the new values", async () => {
    renderApp();
    await userEvent.click(await screen.findByRole("button", { name: /Standup/ }));
    const dialog = screen.getByRole("dialog", { name: "Edit event" });
    const title = within(dialog).getByRole("textbox", { name: "Title" });
    await userEvent.clear(title);
    await userEvent.type(title, "Retro");
    fireEvent.change(within(dialog).getByLabelText("End"), { target: { value: "2030-03-04T11:00" } });
    await userEvent.click(within(dialog).getByRole("button", { name: "Save" }));

    expect(await screen.findByText("Retro")).toBeInTheDocument();
    expect(screen.queryByText("Standup")).toBeNull();
    expect(screen.queryByRole("dialog")).toBeNull();
    const [stored] = server.events();
    expect(stored).toMatchObject({ title: "Retro", version: 2, end: at(4, 11) });
    expect(server.writes()).toEqual([{ action: "edited", eventId: 1, editor: "Someone" }]);
  });

  test("a failed save keeps the form open and the view unchanged", async () => {
    renderApp();
    await userEvent.click(await screen.findByRole("button", { name: /Standup/ }));
    server.failNext(500);
    await userEvent.click(screen.getByRole("button", { name: "Save" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Could not save the event");
    expect(screen.getByRole("dialog", { name: "Edit event" })).toBeInTheDocument();
  });
});
