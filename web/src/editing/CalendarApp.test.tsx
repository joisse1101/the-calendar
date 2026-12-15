import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeAll, beforeEach, describe, expect, test, vi } from "vitest";
import { createMockServer, type MockServer } from "../api/mockServer";
import { CalendarApp } from "./CalendarApp";
import { SessionProvider } from "../session/SessionProvider";
import { TestSession } from "../test/session";
import { TEST_TIME_ZONE } from "../test/timeZone";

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
  server = createMockServer([{ title: "Standup", start: at(4, 9), end: at(4, 10) }]);
  vi.stubGlobal("fetch", server.fetch);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

function renderApp() {
  render(<CalendarApp initialDate={new Date(2030, 2, 4)} initialView="day" />, { wrapper: TestSession });
}

/**
 * Waits for `found`, then runs the effects still pending from the render that showed it, so that
 * their reads cannot take a failure or be counted as caused by what the test does next.
 */
async function afterEffects<T>(found: Promise<T>): Promise<T> {
  const result = await found;
  await act(async () => {});
  return result;
}

describe("CalendarApp", () => {
  test("creating an event closes the form and shows it in the view, saved under the device's name", async () => {
    renderApp();
    await userEvent.click(await afterEffects(screen.findByRole("button", { name: "Add event" })));
    const dialog = screen.getByRole("dialog", { name: "New event" });
    await userEvent.type(within(dialog).getByRole("textbox", { name: "Title" }), "Lunch with carol");
    await userEvent.click(within(dialog).getByRole("button", { name: "Save event" }));

    expect(await within(screen.getByRole("main")).findByText("Lunch with carol")).toBeInTheDocument();
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(server.writes()).toEqual([{ action: "added", eventId: 2, editor: "alice" }]);
  });

  test("the header Add event button opens the form on the shown date", async () => {
    renderApp();
    await userEvent.click(await afterEffects(screen.findByRole("button", { name: "Add event" })));
    expect(screen.getByLabelText("Date")).toHaveValue("2030-03-04");
    expect(screen.getByLabelText("Starts")).toHaveValue("12:00");
    expect(screen.getByLabelText("Ends (optional)")).toHaveValue("");
  });

  test("editing an event sends its version and the view shows the new values", async () => {
    renderApp();
    await userEvent.click(await afterEffects(screen.findByRole("button", { name: /Standup/ })));
    const dialog = screen.getByRole("dialog", { name: "Edit event" });
    const title = within(dialog).getByRole("textbox", { name: "Title" });
    await userEvent.clear(title);
    await userEvent.type(title, "Retro");
    fireEvent.change(within(dialog).getByLabelText("Starts"), { target: { value: "08:00" } });
    await userEvent.click(within(dialog).getByRole("button", { name: "Save event" }));

    expect(await within(screen.getByRole("main")).findByText("Retro")).toBeInTheDocument();
    expect(within(screen.getByRole("main")).queryByText("Standup")).toBeNull();
    expect(screen.queryByRole("dialog")).toBeNull();
    const [stored] = server.events();
    expect(stored).toMatchObject({ title: "Retro", version: 2, start: at(4, 8), end: at(4, 10) });
    expect(server.writes()).toEqual([{ action: "edited", eventId: 1, editor: "alice" }]);
  });

  test("after a save, a month read earlier shows no remembered events while it is read again", async () => {
    server.seed({ title: "April fair", start: new Date(2030, 3, 2, 9).toISOString(), end: new Date(2030, 3, 2, 10).toISOString() });
    render(<CalendarApp initialDate={new Date(2030, 2, 4)} initialView="month" />, { wrapper: TestSession });
    const main = () => within(screen.getByRole("main"));
    await main().findByText("Standup");
    await userEvent.click(screen.getByRole("button", { name: "Next" }));
    await main().findByText("April fair");
    await userEvent.click(screen.getByRole("button", { name: "Previous" }));
    await afterEffects(main().findByText("Standup"));

    await userEvent.click(screen.getByRole("button", { name: "Add event" }));
    const dialog = screen.getByRole("dialog", { name: "New event" });
    await userEvent.type(within(dialog).getByRole("textbox", { name: "Title" }), "Lunch with carol");
    await userEvent.click(within(dialog).getByRole("button", { name: "Save event" }));
    await afterEffects(main().findByText("Lunch with carol"));
    server.stallNext();
    await userEvent.click(screen.getByRole("button", { name: "Next" }));

    expect(screen.getByRole("grid", { name: "April 2030" })).toBeInTheDocument();
    expect(main().queryByText("April fair")).toBeNull();
  });

  test("a save that finds the event changed keeps the typed text and forgets the month read earlier", async () => {
    server.seed({ title: "April fair", start: new Date(2030, 3, 2, 9).toISOString(), end: new Date(2030, 3, 2, 10).toISOString() });
    render(<CalendarApp initialDate={new Date(2030, 2, 4)} initialView="month" />, { wrapper: TestSession });
    const main = () => within(screen.getByRole("main"));
    await main().findByText("Standup");
    await userEvent.click(screen.getByRole("button", { name: "Next" }));
    await main().findByText("April fair");
    await userEvent.click(screen.getByRole("button", { name: "Previous" }));
    await userEvent.click(await afterEffects(main().findByRole("button", { name: /Standup/ })));
    const dialog = screen.getByRole("dialog", { name: "Edit event" });
    const title = within(dialog).getByRole("textbox", { name: "Title" });
    await userEvent.clear(title);
    await userEvent.type(title, "Retro");
    await server.fetchAs("carol")("/api/events/1", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title: "Moved", start: at(4, 9), end: at(4, 10), allDay: false, timeZone: TEST_TIME_ZONE, people: [], repeat: null, version: 1 }),
    });

    await userEvent.click(within(dialog).getByRole("button", { name: "Save event" }));

    expect(await within(dialog).findByRole("alert")).toHaveTextContent("carol");
    expect(title).toHaveValue("Retro");
    await afterEffects(main().findByText("Moved"));
    await userEvent.click(within(dialog).getByRole("button", { name: "Cancel" }));
    server.stallNext();
    await userEvent.click(screen.getByRole("button", { name: "Next" }));
    expect(screen.getByRole("grid", { name: "April 2030" })).toBeInTheDocument();
    expect(main().queryByText("April fair")).toBeNull();
  });

  test("the edit form names who last changed the event", async () => {
    await server.fetchAs("bob")("/api/events/1", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title: "Standup", start: at(4, 9), end: at(4, 10), allDay: false, timeZone: TEST_TIME_ZONE, people: [], repeat: null, version: 1 }),
    });
    renderApp();
    await within(screen.getByRole("main")).findByText("Last changed by bob");
    await userEvent.click(screen.getByRole("button", { name: /Standup/ }));
    expect(within(screen.getByRole("dialog", { name: "Edit event" })).getByText("Last changed by bob")).toBeInTheDocument();
  });

  test("a name disabled while the form was open is dropped after the refused save", async () => {
    render(
      <SessionProvider>
        <CalendarApp initialDate={new Date(2030, 2, 4)} initialView="day" />
      </SessionProvider>,
    );
    await userEvent.click(await afterEffects(screen.findByRole("button", { name: "Add event" })));
    const dialog = screen.getByRole("dialog", { name: "New event" });
    await userEvent.type(within(dialog).getByRole("textbox", { name: "Title" }), "Swimming");
    await userEvent.click(within(dialog).getByRole("button", { name: "Just me" }));
    await userEvent.click(within(dialog).getByRole("button", { name: "bob" }));
    server.setDisabled("bob", true);
    await userEvent.click(within(dialog).getByRole("button", { name: "Save event" }));

    expect(await within(dialog).findByRole("alert")).toHaveTextContent("The list of names changed.");
    await waitFor(() => expect(within(dialog).queryByRole("button", { name: "bob" })).toBeNull());
    expect(within(dialog).getByRole("button", { name: "alice" })).toHaveAttribute("aria-pressed", "true");
    await userEvent.click(within(dialog).getByRole("button", { name: "Save event" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(server.events().find((event) => event.title === "Swimming")?.people).toEqual([1]);
  });

  test("a failed save keeps the form open and the view unchanged", async () => {
    renderApp();
    await userEvent.click(await afterEffects(screen.findByRole("button", { name: /Standup/ })));
    server.failNext(500);
    await userEvent.click(screen.getByRole("button", { name: "Save event" }));
    expect(await screen.findByRole("alert")).toHaveTextContent('Couldn\'t save "Standup". Check your connection and try again.');
    expect(screen.getByRole("dialog", { name: "Edit event" })).toBeInTheDocument();
  });
});

describe("CalendarApp deletion", () => {
  async function openDeleteDialog() {
    renderApp();
    await userEvent.click(await afterEffects(screen.findByRole("button", { name: /Standup/ })));
    await userEvent.click(within(screen.getByRole("dialog", { name: "Edit event" })).getByRole("button", { name: "Delete event" }));
    return screen.getByRole("dialog", { name: "Delete this event?" });
  }

  test("the question names the event and who the delete is recorded under, with focus on Cancel", async () => {
    const dialog = await openDeleteDialog();
    expect(dialog).toHaveAccessibleDescription('This removes "Standup" for everyone. The change is recorded under alice.');
    const buttons = within(dialog).getAllByRole("button");
    expect(buttons.map((b) => b.textContent)).toEqual(["Delete event", "Cancel"]);
    expect(buttons[1]).toHaveFocus();
  });

  test("a press outside closes the dialog without deleting and leaves the form open", async () => {
    const dialog = await openDeleteDialog();
    const before = server.requestCount();
    await userEvent.click(dialog);

    expect(screen.queryByRole("dialog", { name: "Delete this event?" })).toBeNull();
    expect(screen.getByRole("dialog", { name: "Edit event" })).toBeInTheDocument();
    expect(server.requestCount()).toBe(before);
  });

  test("cancelling the confirmation sends no request and keeps the event", async () => {
    const dialog = await openDeleteDialog();
    const before = server.requestCount();
    await userEvent.click(within(dialog).getByRole("button", { name: "Cancel" }));

    expect(server.requestCount()).toBe(before);
    expect(screen.queryByRole("dialog", { name: "Delete this event?" })).toBeNull();
    expect(server.events()).toHaveLength(1);
  });

  test("confirming deletes with the version, closes both dialogs and removes the event", async () => {
    const dialog = await openDeleteDialog();
    await userEvent.click(within(dialog).getByRole("button", { name: "Delete event" }));

    await waitFor(() => expect(within(screen.getByRole("main")).queryByText("Standup")).toBeNull());
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(server.events()).toEqual([]);
    expect(server.writes()).toEqual([{ action: "removed", eventId: 1, editor: "alice" }]);
  });

  test("while the request is in flight the actions are disabled and a second click sends nothing", async () => {
    const dialog = await openDeleteDialog();
    const release = server.stallNext();
    const before = server.requestCount();
    await userEvent.click(within(dialog).getByRole("button", { name: "Delete event" }));

    expect(await within(dialog).findByRole("status")).toHaveTextContent("Deleting");
    expect(within(dialog).getByRole("button", { name: "Delete event" })).toBeDisabled();
    expect(within(dialog).getByRole("button", { name: "Cancel" })).toBeDisabled();
    fireEvent.click(within(dialog).getByRole("button", { name: "Delete event" }));
    expect(server.requestCount()).toBe(before + 1);

    await act(async () => release());
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(server.writes()).toHaveLength(1);
  });

  test("a server error keeps the dialog open and Delete event then works again", async () => {
    const dialog = await openDeleteDialog();
    server.failNext(500);
    await userEvent.click(within(dialog).getByRole("button", { name: "Delete event" }));

    expect(await within(dialog).findByRole("alert")).toHaveTextContent('Couldn\'t delete "Standup". Check your connection and try again.');
    expect(server.events()).toHaveLength(1);
    await userEvent.click(within(dialog).getByRole("button", { name: "Delete event" }));

    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(server.events()).toEqual([]);
  });

  test("a rate-limited delete asks to try again shortly", async () => {
    const dialog = await openDeleteDialog();
    server.rateLimitNext();
    await userEvent.click(within(dialog).getByRole("button", { name: "Delete event" }));
    expect(await within(dialog).findByRole("alert")).toHaveTextContent("Try again shortly");
  });

  test("a 409 says the event changed and leaves it in place", async () => {
    const dialog = await openDeleteDialog();
    const [stored] = server.events();
    const response = await server.fetchAs("carol")("/api/events/1", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title: "Moved",
        start: stored.start,
        end: stored.end,
        allDay: stored.allDay,
        timeZone: TEST_TIME_ZONE,
        people: stored.people,
        repeat: null,
        version: stored.version,
      }),
    });
    expect(response.status).toBe(200);
    await userEvent.click(within(dialog).getByRole("button", { name: "Delete event" }));

    expect(await within(dialog).findByRole("alert")).toHaveTextContent(
      "This event changed meanwhile, so it was not deleted.",
    );
    expect(server.events()).toHaveLength(1);

    await userEvent.click(within(dialog).getByRole("button", { name: "Reload" }));
    expect(await within(screen.getByRole("main")).findByText("Moved")).toBeInTheDocument();
    expect(screen.queryByRole("dialog")).toBeNull();
  });
});

describe("CalendarApp recent changes", () => {
  test("the panel is a list and a new add appears at its top without reload", async () => {
    renderApp();
    const list = await screen.findByRole("list", { name: "Recent changes" }).catch(() => undefined);
    expect(list).toBeUndefined(); // empty log shows the empty state, not a list
    expect(await screen.findByText("No changes yet. Add, edit or delete an event and it shows up here.")).toBeInTheDocument();

    await userEvent.click(await afterEffects(screen.findByRole("button", { name: "Add event" })));
    const dialog = screen.getByRole("dialog", { name: "New event" });
    await userEvent.type(within(dialog).getByRole("textbox", { name: "Title" }), "Lunch <b>x</b>");
    await userEvent.click(within(dialog).getByRole("button", { name: "Save event" }));

    const panel = await screen.findByRole("list", { name: "Recent changes" });
    const items = within(panel).getAllByRole("listitem");
    expect(items[0]).toHaveTextContent("alice added Lunch <b>x</b>");
    expect(panel.querySelector("b")).toBeNull();
  });

  test("newest entry is listed first", async () => {
    renderApp();
    await userEvent.click(await afterEffects(screen.findByRole("button", { name: /Standup/ })));
    let dialog = screen.getByRole("dialog", { name: "Edit event" });
    await userEvent.click(within(dialog).getByRole("button", { name: "Save event" }));
    await screen.findByRole("list", { name: "Recent changes" });
    await userEvent.click(await afterEffects(screen.findByRole("button", { name: /Standup/ })));
    dialog = screen.getByRole("dialog", { name: "Edit event" });
    await userEvent.click(within(dialog).getByRole("button", { name: "Delete event" }));
    await userEvent.click(within(screen.getByRole("dialog", { name: "Delete this event?" })).getByRole("button", { name: "Delete event" }));

    await waitFor(() => {
      const items = within(screen.getByRole("list", { name: "Recent changes" })).getAllByRole("listitem");
      expect(items[0]).toHaveTextContent("alice removed Standup");
      expect(items[1]).toHaveTextContent("alice edited Standup");
    });
  });

  test("the panel shows the newest 50 changes", async () => {
    for (let count = 1; count <= 51; count += 1) {
      await server.fetchAs("bob")("/api/events", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title: `Entry ${count}`, start: at(5, 9), end: at(5, 10), allDay: false, timeZone: TEST_TIME_ZONE, people: [], repeat: null }),
      });
    }
    renderApp();
    const list = await screen.findByRole("list", { name: "Recent changes" });
    const items = within(list).getAllByRole("listitem");
    expect(items).toHaveLength(50);
    expect(items[0]).toHaveTextContent("bob added Entry 51");
    expect(items[49]).toHaveTextContent("bob added Entry 2");
  });
});

describe("CalendarApp last editor", () => {
  function main() {
    return within(screen.getByRole("main"));
  }

  test("is named from updatedBy, whatever the log holds", async () => {
    server = createMockServer([{ title: "Standup", start: at(4, 9), end: at(4, 10), updatedBy: 3 }]);
    vi.stubGlobal("fetch", server.fetch);
    renderApp();
    expect(await main().findByText("Last changed by carol")).toBeInTheDocument();
    expect(main().getByRole("img", { name: "carol" })).toBeInTheDocument();
  });

  test("shows nothing for an event nobody is known to have changed", async () => {
    renderApp();
    expect(await main().findByText("Standup")).toBeInTheDocument();
    expect(screen.getByRole("main").querySelector(".editor-badge")).toBeNull();
  });

  test("names each date of a series by who changed it", async () => {
    const weekly = {
      freq: "week" as const,
      every: 1,
      days: [0],
      monthBy: "date" as const,
      ends: "never" as const,
    };
    server = createMockServer([
      { title: "Choir", start: at(4, 9), end: at(4, 10), timeZone: TEST_TIME_ZONE, repeat: weekly, updatedBy: 1 },
    ]);
    vi.stubGlobal("fetch", server.fetch);
    await server.fetchAs("bob")("/api/events/1", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title: "Choir",
        start: at(11, 9),
        end: at(11, 10),
        allDay: false,
        timeZone: TEST_TIME_ZONE,
        people: [],
        repeat: null,
        scope: "one",
        occurrenceDate: "2030-03-11",
        version: 1,
      }),
    });
    render(<CalendarApp initialDate={new Date(2030, 2, 4)} initialView="day" />, { wrapper: TestSession });
    expect(await main().findByText("Last changed by alice")).toBeInTheDocument();
    for (let day = 0; day < 7; day += 1) await userEvent.click(screen.getByRole("button", { name: "Next" }));
    expect(await main().findByText("Last changed by bob")).toBeInTheDocument();
  });
});

describe("CalendarApp deletion of part of a series", () => {
  const weekly = { freq: "week" as const, every: 1, days: [0], monthBy: "date" as const, ends: "never" as const };

  /** Opens Monday 11 March of a weekly "Choir" and asks to delete it with `scope` chosen. */
  async function askToDelete(scope: "This event" | "This and following" | "All events") {
    server = createMockServer([{ title: "Choir", start: at(4, 9), end: at(4, 10), timeZone: TEST_TIME_ZONE, repeat: weekly }]);
    vi.stubGlobal("fetch", server.fetch);
    render(<CalendarApp initialDate={new Date(2030, 2, 11)} initialView="day" />, { wrapper: TestSession });
    await userEvent.click(await afterEffects(screen.findByRole("button", { name: /Choir/ })));
    const form = screen.getByRole("dialog", { name: "Edit event" });
    await userEvent.click(within(form).getByRole("radio", { name: scope }));
    await userEvent.click(within(form).getByRole("button", { name: "Delete event" }));
    return screen.getByRole("dialog", { name: "Delete this event?" });
  }

  test("This event names the one date and removes only it", async () => {
    const dialog = await askToDelete("This event");
    expect(dialog).toHaveAccessibleDescription(
      'This removes "Choir" for everyone. Only the one on 11 Mar. The change is recorded under alice.',
    );
    await userEvent.click(within(dialog).getByRole("button", { name: "Delete event" }));

    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(server.changeLog()[0]).toMatchObject({ action: "removed", scope: "one", occurrenceDate: "2030-03-11" });
    expect(server.events()).toMatchObject([{ id: 1, repeat: weekly }]);
  });

  test("This and following names the date and every one after it and ends the series before it", async () => {
    const dialog = await askToDelete("This and following");
    expect(dialog).toHaveAccessibleDescription(
      'This removes "Choir" for everyone. The one on 11 Mar and every one after it. The change is recorded under alice.',
    );
    await userEvent.click(within(dialog).getByRole("button", { name: "Delete event" }));

    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(server.changeLog()[0]).toMatchObject({ action: "removed", scope: "following", occurrenceDate: "2030-03-11" });
    expect(server.events()).toMatchObject([{ id: 1, repeat: { ends: "date", until: "2030-03-10" } }]);
  });

  test("All events says every event in the series and removes it", async () => {
    const dialog = await askToDelete("All events");
    expect(dialog).toHaveAccessibleDescription(
      'This removes "Choir" for everyone. Every event in the series. The change is recorded under alice.',
    );
    await userEvent.click(within(dialog).getByRole("button", { name: "Delete event" }));

    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(server.changeLog()[0]).toMatchObject({ action: "removed", scope: "all", occurrenceDate: "2030-03-11" });
    expect(server.events()).toEqual([]);
  });

  test("a series that changed meanwhile is not deleted and the dialog says so", async () => {
    const dialog = await askToDelete("All events");
    await server.fetchAs("bob")("/api/events/1", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title: "Choir (bob)",
        start: at(4, 9),
        end: at(4, 10),
        allDay: false,
        timeZone: TEST_TIME_ZONE,
        people: [],
        repeat: weekly,
        scope: "all",
        occurrenceDate: "2030-03-11",
        version: 1,
      }),
    });
    await userEvent.click(within(dialog).getByRole("button", { name: "Delete event" }));

    expect(await within(dialog).findByRole("alert")).toHaveTextContent("This event changed meanwhile, so it was not deleted.");
    expect(server.events()).toHaveLength(1);
  });
});
