import { act, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeAll, beforeEach, describe, expect, test, vi } from "vitest";
import { createMockServer, type MockServer } from "../api/mockServer";
import { setViewportWidth } from "../test/mockViewport";
import { CalendarApp } from "./CalendarApp";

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

function useServer(events: Parameters<typeof createMockServer>[0]) {
  server = createMockServer(events);
  vi.stubGlobal("fetch", server.fetch);
}

beforeEach(() => {
  window.history.replaceState(null, "", "/");
});

afterEach(() => {
  vi.unstubAllGlobals();
  setViewportWidth(1280);
});

function renderApp() {
  render(<CalendarApp initialDate={new Date(2030, 2, 4)} initialView="day" />);
}

const STANDUP = { title: "Standup", category: "meeting", start: at(4, 9), end: at(4, 10) };
const WIDTHS = [1280, 768, 390];

const EMPTY_DAY = "Nothing planned for this day.";
const DAY = "Monday, March 4, 2030";

/** The add control in the header; phones have it in the day list's footer instead. */
function headerAdd() {
  return within(screen.getByRole("banner")).getByRole("button", { name: "Add event" });
}

describe("empty state", () => {
  test.each(WIDTHS)("at %i px an empty range says so once, with an add control and no error", async (width) => {
    setViewportWidth(width);
    useServer([]);
    renderApp();
    expect(await screen.findAllByText(EMPTY_DAY)).toHaveLength(1);
    // Desktop and tablet: the header's and the one beside the message. Phone: the footer's only.
    const adds = screen.getAllByRole("button", { name: /^Add event/ });
    expect(adds).toHaveLength(width < 640 ? 1 : 2);
    for (const add of adds) expect(add).toBeEnabled();
    expect(screen.queryByText("No events yet")).toBeNull();
    expect(screen.queryByRole("alert")).toBeNull();
  });

  test("the empty add control opens the new event form", async () => {
    useServer([]);
    renderApp();
    const day = await screen.findByRole("region", { name: DAY });
    await userEvent.click(within(day).getByRole("button", { name: "Add event" }));
    expect(screen.getByRole("dialog", { name: "New event" })).toBeInTheDocument();
  });
});

describe("button variants", () => {
  test("only the add-event button on the calendar page is primary, and the form's delete is danger", async () => {
    useServer([STANDUP]);
    renderApp();
    const event = await screen.findByRole("button", { name: /Standup/ });
    const primary = screen.getAllByRole("button").filter((b) => b.classList.contains("button--primary"));
    expect(primary).toEqual([headerAdd()]);

    await userEvent.click(event);
    const form = screen.getByRole("dialog", { name: "Edit event" });
    expect(within(form).getByRole("button", { name: "Save" })).toHaveClass("button--primary");
    expect(within(form).getByRole("button", { name: "Delete" })).toHaveClass("button--danger");
    await userEvent.click(within(form).getByRole("button", { name: "Delete" }));
    const confirm = screen.getByRole("dialog", { name: /Delete "Standup"/ });
    expect(within(confirm).getByRole("button", { name: "Delete" })).toHaveClass("confirm-dialog__button--danger");
  });
});

describe("offline reads", () => {
  test("a failed first read shows the offline message with Retry and not the empty state, and Retry recovers", async () => {
    useServer([STANDUP]);
    server.failNext("network");
    renderApp();
    const banner = await screen.findByRole("alert");
    expect(banner).toHaveTextContent("You are offline");
    expect(screen.queryByText(EMPTY_DAY)).toBeNull();
    expect(screen.queryByText("Standup")).toBeNull();

    await userEvent.click(within(banner).getByRole("button", { name: "Retry" }));
    expect(await screen.findByText("Standup")).toBeInTheDocument();
    await waitFor(() => expect(screen.queryByRole("alert")).toBeNull());
    expect(headerAdd()).toBeEnabled();
  });

  test("a later failed read keeps the loaded events, and Retry refreshes them and removes the message", async () => {
    useServer([STANDUP]);
    renderApp();
    expect(await screen.findByText("Standup")).toBeInTheDocument();

    server.failNext("network");
    act(() => {
      window.dispatchEvent(new Event("online")); // the browser says it is back; the read then fails
    });
    const banner = await screen.findByRole("alert");
    expect(banner).toHaveTextContent("You are offline");
    expect(screen.getByText("Standup")).toBeInTheDocument();

    server.seed({ title: "Added meanwhile", category: "task", start: at(4, 11), end: at(4, 12) });
    await userEvent.click(within(banner).getByRole("button", { name: "Retry" }));
    expect(await screen.findByText("Added meanwhile")).toBeInTheDocument();
    expect(screen.getByText("Standup")).toBeInTheDocument();
    await waitFor(() => expect(screen.queryByRole("alert")).toBeNull());
    expect(headerAdd()).toBeEnabled();
  });

  test("the browser online event after the offline event refetches and recovers", async () => {
    useServer([STANDUP]);
    renderApp();
    expect(await screen.findByText("Standup")).toBeInTheDocument();
    act(() => {
      window.dispatchEvent(new Event("offline"));
    });
    expect(await screen.findByRole("alert")).toHaveTextContent("You are offline");
    const before = server.requestCount();
    act(() => {
      window.dispatchEvent(new Event("online"));
    });
    await waitFor(() => expect(screen.queryByRole("alert")).toBeNull());
    expect(server.requestCount()).toBeGreaterThan(before);
    expect(screen.getByText("Standup")).toBeInTheDocument();
  });

  test.each([502, 503, 504])("a %i gateway reply with no API body shows the offline message", async (status) => {
    vi.stubGlobal("fetch", async () => new Response("", { status }));
    renderApp();
    expect(await screen.findByText(/You are offline/)).toBeInTheDocument();
  });

  test("a server error that is not a lost connection keeps the old error message, not the offline one", async () => {
    useServer([STANDUP]);
    server.failNext(500);
    renderApp();
    expect(await screen.findByRole("alert")).toHaveTextContent("Could not load events");
    expect(screen.queryByText(/You are offline/)).toBeNull();
  });
});

describe("offline writes disabled", () => {
  test.each(WIDTHS)("at %i px going offline disables the add controls and shows the reason", async (width) => {
    setViewportWidth(width);
    useServer([STANDUP]);
    renderApp();
    expect(await screen.findByText("Standup")).toBeInTheDocument();
    act(() => {
      window.dispatchEvent(new Event("offline"));
    });
    expect(await screen.findByRole("alert")).toHaveTextContent("Changes cannot be saved until the connection returns");
    for (const add of screen.getAllByRole("button", { name: /^Add event/ })) expect(add).toBeDisabled();
  });

  test("the empty-day add control is disabled while offline after a load", async () => {
    useServer([]);
    renderApp();
    expect(await screen.findByText(EMPTY_DAY)).toBeInTheDocument();
    act(() => {
      window.dispatchEvent(new Event("offline"));
    });
    await screen.findByRole("alert");
    for (const add of screen.getAllByRole("button", { name: /^Add event/ })) expect(add).toBeDisabled();
  });

  test("Save and Delete in the form, and the delete confirmation, are disabled with the reason", async () => {
    useServer([STANDUP]);
    renderApp();
    await userEvent.click(await screen.findByRole("button", { name: /Standup/ }));
    const form = screen.getByRole("dialog", { name: "Edit event" });
    expect(within(form).getByRole("button", { name: "Save" })).toBeEnabled();
    await userEvent.click(within(form).getByRole("button", { name: "Delete" }));
    const confirm = screen.getByRole("dialog", { name: /Delete "Standup"/ });
    expect(within(confirm).getByRole("button", { name: "Delete" })).toBeEnabled();

    act(() => {
      window.dispatchEvent(new Event("offline"));
    });
    expect(await within(confirm).findByRole("alert")).toHaveTextContent("Changes cannot be saved until the connection returns");
    expect(within(confirm).getByRole("button", { name: "Delete" })).toBeDisabled();
    await userEvent.click(within(confirm).getByRole("button", { name: "Cancel" }));

    expect(within(form).getByRole("button", { name: "Save" })).toBeDisabled();
    expect(within(form).getByRole("button", { name: "Delete" })).toBeDisabled();
    expect(within(form).getByRole("status")).toHaveTextContent("Changes cannot be saved until the connection returns");
    expect(within(form).getByRole("button", { name: "Cancel" })).toBeEnabled();
  });
});

describe.each([
  ["desktop", 1280],
  ["phone (390 px, in the sheet)", 390],
])("edit clash at %s", (_name, width) => {
  async function openStandup() {
    setViewportWidth(width);
    useServer([STANDUP]);
    renderApp();
    await userEvent.click(await screen.findByRole("button", { name: /Standup/ }));
    const form = screen.getByRole("dialog", { name: "Edit event" });
    if (width < 640) expect(form.closest(".sheet")).not.toBeNull();
    return form;
  }

  async function otherPersonSaves(title: string, version: number) {
    await server.fetch("/api/events/1", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title, category: "task", start: STANDUP.start, end: STANDUP.end, allDay: false, version, editor: "bob" }),
    });
  }

  async function typeTitleAndSave(form: HTMLElement, text: string) {
    const title = within(form).getByRole("textbox", { name: "Title" });
    await userEvent.clear(title);
    await userEvent.type(title, text);
    await userEvent.click(within(form).getByRole("button", { name: "Save" }));
  }

  test("a 409 keeps the draft, Reload their version shows the latest with the old text, and saving again works", async () => {
    const form = await openStandup();
    await otherPersonSaves("Changed by bob", 1);
    await typeTitleAndSave(form, "My draft");

    const clash = await within(form).findByRole("alert");
    expect(clash).toHaveTextContent("This event changed while you were editing it");
    expect(within(form).getByRole("textbox", { name: "Title" })).toHaveValue("My draft");

    await userEvent.click(within(clash).getByRole("button", { name: "Reload their version" }));
    await waitFor(() => expect(within(form).getByRole("textbox", { name: "Title" })).toHaveValue("Changed by bob"));
    expect(within(form).queryByRole("alert")).toBeNull();
    expect(within(form).getByRole("group", { name: "Your earlier text" })).toHaveTextContent("Title: My draft");

    await typeTitleAndSave(form, "Merged by hand");
    await waitFor(() => expect(screen.queryByRole("dialog", { name: "Edit event" })).toBeNull());
    expect(server.events()[0]).toMatchObject({ title: "Merged by hand", version: 3 });
  });

  test("a second clash repeats the flow and shows the newest earlier text", async () => {
    const form = await openStandup();
    await otherPersonSaves("Bob one", 1);
    await typeTitleAndSave(form, "Draft one");
    await userEvent.click(await within(form).findByRole("button", { name: "Reload their version" }));
    await waitFor(() => expect(within(form).getByRole("textbox", { name: "Title" })).toHaveValue("Bob one"));

    await otherPersonSaves("Bob two", 2);
    await typeTitleAndSave(form, "Draft two");
    expect(await within(form).findByRole("alert")).toHaveTextContent("changed while you were editing");
    expect(within(form).getByRole("textbox", { name: "Title" })).toHaveValue("Draft two");
    await userEvent.click(within(form).getByRole("button", { name: "Reload their version" }));
    await waitFor(() => expect(within(form).getByRole("textbox", { name: "Title" })).toHaveValue("Bob two"));
    expect(within(form).getByRole("group", { name: "Your earlier text" })).toHaveTextContent("Title: Draft two");
  });

  test("a deleted event says so, offers no reload, keeps the text and can be closed", async () => {
    const form = await openStandup();
    await server.fetch("/api/events/1", {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ version: 1, editor: "bob" }),
    });
    await typeTitleAndSave(form, "My draft");

    const clash = await within(form).findByRole("alert");
    expect(clash).toHaveTextContent("deleted");
    expect(within(form).queryByRole("button", { name: "Reload their version" })).toBeNull();
    expect(within(form).getByRole("textbox", { name: "Title" })).toHaveValue("My draft");
    expect(within(form).getByRole("button", { name: "Save" })).toBeDisabled();
    expect(within(form).getByRole("button", { name: "Delete" })).toBeDisabled();

    await userEvent.click(within(form).getByRole("button", { name: "Cancel" }));
    expect(screen.queryByRole("dialog", { name: "Edit event" })).toBeNull();
    await waitFor(() => expect(screen.queryByText("Standup")).toBeNull());
  });

  test("a reload that finds the event deleted switches to the deleted message", async () => {
    const form = await openStandup();
    await otherPersonSaves("Changed by bob", 1);
    await typeTitleAndSave(form, "My draft");
    const reload = await within(form).findByRole("button", { name: "Reload their version" });
    await server.fetch("/api/events/1", {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ version: 2, editor: "bob" }),
    });
    await userEvent.click(reload);
    expect(await within(form).findByRole("alert")).toHaveTextContent("deleted");
    expect(within(form).queryByRole("button", { name: "Reload their version" })).toBeNull();
    expect(within(form).getByRole("textbox", { name: "Title" })).toHaveValue("My draft");
  });
});
