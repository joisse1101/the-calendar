import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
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
    expect(server.writes()).toEqual([{ action: "added", eventId: 2, editor: "Alice Doe" }]);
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
    expect(server.writes()).toEqual([{ action: "edited", eventId: 1, editor: "Alice Doe" }]);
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

describe("CalendarApp deletion", () => {
  async function openDeleteDialog() {
    renderApp();
    await userEvent.click(await screen.findByRole("button", { name: /Standup/ }));
    await userEvent.click(within(screen.getByRole("dialog", { name: "Edit event" })).getByRole("button", { name: "Delete" }));
    return screen.getByRole("dialog", { name: /Delete/ });
  }

  test("cancelling the confirmation sends no request and keeps the event", async () => {
    const dialog = await openDeleteDialog();
    const before = server.requestCount();
    await userEvent.click(within(dialog).getByRole("button", { name: "Cancel" }));

    expect(server.requestCount()).toBe(before);
    expect(screen.queryByRole("dialog", { name: /Delete/ })).toBeNull();
    expect(server.events()).toHaveLength(1);
  });

  test("confirming deletes with the version, closes both dialogs and removes the event", async () => {
    const dialog = await openDeleteDialog();
    await userEvent.click(within(dialog).getByRole("button", { name: "Delete" }));

    await waitFor(() => expect(screen.queryByText("Standup")).toBeNull());
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(server.events()).toEqual([]);
    expect(server.writes()).toEqual([{ action: "removed", eventId: 1, editor: "Alice Doe" }]);
  });

  test("while the request is in flight the actions are disabled and a second click sends nothing", async () => {
    const dialog = await openDeleteDialog();
    const release = server.stallNext();
    const before = server.requestCount();
    await userEvent.click(within(dialog).getByRole("button", { name: "Delete" }));

    expect(await within(dialog).findByRole("status")).toHaveTextContent("Deleting");
    expect(within(dialog).getByRole("button", { name: "Delete" })).toBeDisabled();
    expect(within(dialog).getByRole("button", { name: "Cancel" })).toBeDisabled();
    fireEvent.click(within(dialog).getByRole("button", { name: "Delete" }));
    expect(server.requestCount()).toBe(before + 1);

    await act(async () => release());
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(server.writes()).toHaveLength(1);
  });

  test("a server error keeps the dialog open and Retry then deletes the event", async () => {
    const dialog = await openDeleteDialog();
    server.failNext(500);
    await userEvent.click(within(dialog).getByRole("button", { name: "Delete" }));

    expect(await within(dialog).findByRole("alert")).toHaveTextContent("Could not delete the event");
    expect(server.events()).toHaveLength(1);
    await userEvent.click(within(dialog).getByRole("button", { name: "Retry" }));

    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(server.events()).toEqual([]);
  });

  test("a rate-limited delete asks to try again shortly", async () => {
    const dialog = await openDeleteDialog();
    server.rateLimitNext();
    await userEvent.click(within(dialog).getByRole("button", { name: "Delete" }));
    expect(await within(dialog).findByRole("alert")).toHaveTextContent("Try again shortly");
  });

  test("a 409 says the event changed and leaves it in place", async () => {
    const dialog = await openDeleteDialog();
    const [stored] = server.events();
    const response = await server.fetch("/api/events/1", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title: "Moved",
        category: stored.category,
        start: stored.start,
        end: stored.end,
        allDay: stored.allDay,
        version: stored.version,
        editor: "carol",
      }),
    });
    expect(response.status).toBe(200);
    await userEvent.click(within(dialog).getByRole("button", { name: "Delete" }));

    expect(await within(dialog).findByRole("alert")).toHaveTextContent(
      "This event changed meanwhile, so it was not deleted.",
    );
    expect(server.events()).toHaveLength(1);

    await userEvent.click(within(dialog).getByRole("button", { name: "Reload" }));
    expect(await screen.findByText("Moved")).toBeInTheDocument();
    expect(screen.queryByRole("dialog")).toBeNull();
  });
});

describe("CalendarApp recent changes", () => {
  test("the panel is a list and a new add appears at its top without reload", async () => {
    renderApp();
    const list = await screen.findByRole("list", { name: "Recent changes" }).catch(() => undefined);
    expect(list).toBeUndefined(); // empty log shows the empty state, not a list
    expect(await screen.findByText("No changes yet.")).toBeInTheDocument();

    await userEvent.click(await screen.findByRole("button", { name: "Add event" }));
    const dialog = screen.getByRole("dialog", { name: "New event" });
    await userEvent.type(within(dialog).getByRole("textbox", { name: "Title" }), "Lunch <b>x</b>");
    await userEvent.click(within(dialog).getByRole("button", { name: "Save" }));

    const panel = await screen.findByRole("list", { name: "Recent changes" });
    const items = within(panel).getAllByRole("listitem");
    expect(items[0]).toHaveTextContent("Alice Doe added Lunch <b>x</b>");
    expect(panel.querySelector("b")).toBeNull();
  });

  test("newest entry is listed first", async () => {
    renderApp();
    await userEvent.click(await screen.findByRole("button", { name: /Standup/ }));
    let dialog = screen.getByRole("dialog", { name: "Edit event" });
    await userEvent.click(within(dialog).getByRole("button", { name: "Save" }));
    await screen.findByRole("list", { name: "Recent changes" });
    await userEvent.click(await screen.findByRole("button", { name: /Standup/ }));
    dialog = screen.getByRole("dialog", { name: "Edit event" });
    await userEvent.click(within(dialog).getByRole("button", { name: "Delete" }));
    await userEvent.click(within(screen.getByRole("dialog", { name: /Delete/ })).getByRole("button", { name: "Delete" }));

    await waitFor(() => {
      const items = within(screen.getByRole("list", { name: "Recent changes" })).getAllByRole("listitem");
      expect(items[0]).toHaveTextContent("Alice Doe removed Standup");
      expect(items[1]).toHaveTextContent("Alice Doe edited Standup");
    });
  });

  test("the edit form shows the badge with the newest editor of that event", async () => {
    const standup = server.events()[0];
    await server.fetch(`/api/events/${standup.id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...standup, editor: "alice", version: 1 }),
    });
    await server.fetch(`/api/events/${standup.id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...standup, editor: "bob", version: 2 }),
    });
    renderApp();
    await screen.findByRole("list", { name: "Recent changes" });
    await userEvent.click(await screen.findByRole("button", { name: /Standup/ }));
    const dialog = screen.getByRole("dialog", { name: "Edit event" });
    expect(within(dialog).getByRole("img", { name: "bob" })).toHaveClass("editor-badge");
    expect(within(dialog).queryByRole("img", { name: "alice" })).toBeNull();
  });

  test("the board lists entries from the panel and Back to calendar returns", async () => {
    server.seed({ title: "Old", category: "task", start: at(5, 9), end: at(5, 10) });
    renderApp();
    await userEvent.click(await screen.findByRole("button", { name: "Add event" }));
    const dialog = screen.getByRole("dialog", { name: "New event" });
    await userEvent.type(within(dialog).getByRole("textbox", { name: "Title" }), "Picnic");
    await userEvent.click(within(dialog).getByRole("button", { name: "Save" }));
    await screen.findByRole("list", { name: "Recent changes" });

    await userEvent.click(screen.getByRole("button", { name: "See what changed" }));
    const board = screen.getByRole("region", { name: "What changed" });
    const all = await within(board).findByRole("list", { name: "All changes" });
    expect(within(all).getAllByRole("listitem")[0]).toHaveTextContent("Alice Doe added Picnic");
    expect(screen.queryByRole("button", { name: "Add event" })).toBeNull();

    await userEvent.click(within(board).getByRole("button", { name: "Back to calendar" }));
    expect(screen.queryByRole("region", { name: "What changed" })).toBeNull();
    expect(await screen.findByRole("button", { name: "Add event" })).toBeInTheDocument();
  });
});
