import { act, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeAll, beforeEach, describe, expect, test, vi } from "vitest";
import { createMockServer, type MockServer } from "../api/mockServer";
import { setViewportWidth } from "../test/mockViewport";
import { CalendarApp } from "./CalendarApp";
import { TestSession } from "../test/session";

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
  render(<CalendarApp initialDate={new Date(2030, 2, 4)} initialView="day" />, { wrapper: TestSession });
}

const STANDUP = { title: "Standup", category: "meeting", start: at(4, 9), end: at(4, 10) };
const WIDTHS = [1280, 768, 390];

const EMPTY_DAY = "Nothing planned for this day.";
const DAY = "Monday, March 4, 2030";
const OFFLINE = "Can't reach the server. What you see may be out of date.";

/**
 * Runs the effects still pending after a findBy*. The page passes a successful read on to the
 * connection in one, which would otherwise run after an event fired here and undo it.
 */
async function flushEffects() {
  await act(async () => {});
}

async function goOffline() {
  await flushEffects();
  act(() => {
    window.dispatchEvent(new Event("offline"));
  });
}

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
    expect(within(form).getByRole("button", { name: "Save event" })).toHaveClass("button--primary");
    expect(within(form).getByRole("button", { name: "Delete event" })).toHaveClass("button--danger");
    await userEvent.click(within(form).getByRole("button", { name: "Delete event" }));
    const confirm = screen.getByRole("dialog", { name: "Delete this event?" });
    expect(within(confirm).getByRole("button", { name: "Delete event" })).toHaveClass("confirm-dialog__button--danger");
  });
});

describe("offline reads", () => {
  test("a failed first read shows the offline message with Retry and not the empty state, and Retry recovers", async () => {
    useServer([STANDUP]);
    server.failNext("network");
    renderApp();
    const banner = await screen.findByRole("alert");
    expect(banner).toHaveTextContent(OFFLINE);
    expect(within(screen.getByRole("banner")).getByText("Refresh failed")).toBeInTheDocument();
    expect(screen.queryByText(EMPTY_DAY)).toBeNull();
    expect(screen.queryByText("Standup")).toBeNull();

    await userEvent.click(within(banner).getByRole("button", { name: "Retry" }));
    expect(await screen.findByText("Standup")).toBeInTheDocument();
    await waitFor(() => expect(screen.queryByRole("alert")).toBeNull());
    expect(screen.queryByText("Refresh failed")).toBeNull();
    expect(headerAdd()).toBeEnabled();
  });

  test("a later failed read keeps the loaded events, and Retry refreshes them and removes the message", async () => {
    useServer([STANDUP]);
    renderApp();
    expect(await screen.findByText("Standup")).toBeInTheDocument();

    await flushEffects();
    server.failNext("network");
    act(() => {
      window.dispatchEvent(new Event("online")); // the browser says it is back; the read then fails
    });
    const banner = await screen.findByRole("alert");
    expect(banner).toHaveTextContent(OFFLINE);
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
    await goOffline();
    expect(await screen.findByRole("alert")).toHaveTextContent(OFFLINE);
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
    // The page banner says it; the panel under it does not repeat it.
    expect(await screen.findByRole("alert")).toHaveTextContent(OFFLINE);
    expect(screen.getAllByText(OFFLINE)).toHaveLength(1);
  });

  test("a server error that is not a lost connection keeps the old error message, not the offline one", async () => {
    useServer([STANDUP]);
    server.failNext(500);
    renderApp();
    expect(await screen.findByRole("alert")).toHaveTextContent("Could not load events");
    expect(screen.queryByText(OFFLINE)).toBeNull();
  });
});

describe("offline with nothing read", () => {
  const NO_ANSWER = async () => {
    throw new TypeError("Failed to fetch");
  };

  test.each(WIDTHS)("at %i px a failed first read keeps the grid and the add control and calls nothing empty", async (width) => {
    setViewportWidth(width);
    vi.stubGlobal("fetch", NO_ANSWER);
    render(<CalendarApp initialDate={new Date(2030, 2, 4)} initialView="month" />, { wrapper: TestSession });
    expect(await screen.findByRole("alert")).toHaveTextContent(OFFLINE);
    expect(screen.getByRole("grid", { name: "March 2030" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: width < 640 ? /^Add event on/ : "Add event" })).toBeEnabled();
    expect(screen.queryByText(/Nothing planned|\d+ events?$/)).toBeNull();
  });

  test.each(WIDTHS)("at %i px moving to another month offline keeps the grid and the add control", async (width) => {
    setViewportWidth(width);
    useServer([STANDUP]);
    render(<CalendarApp initialDate={new Date(2030, 2, 4)} initialView="month" />, { wrapper: TestSession });
    await screen.findByRole("grid", { name: "March 2030" });
    vi.stubGlobal("fetch", NO_ANSWER);
    await goOffline();
    await userEvent.click(screen.getByRole("button", { name: "Next" }));

    expect(screen.getByRole("grid", { name: "April 2030" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: width < 640 ? /^Add event on/ : "Add event" })).toBeEnabled();
    expect(screen.queryByText(/Nothing planned|\d+ events?$/)).toBeNull();
  });

  test.each(["week", "day"] as const)("the %s view calls a range never read neither empty nor counted", async (view) => {
    vi.stubGlobal("fetch", NO_ANSWER);
    render(<CalendarApp initialDate={new Date(2030, 2, 4)} initialView={view} />, { wrapper: TestSession });
    expect(await screen.findByRole("alert")).toHaveTextContent(OFFLINE);
    expect(headerAdd()).toBeEnabled();
    expect(screen.queryByText(/Nothing planned|\d+ events?$/)).toBeNull();
  });
});

describe("writes stay usable offline", () => {
  test.each(WIDTHS)("at %i px going offline leaves the add controls usable", async (width) => {
    setViewportWidth(width);
    useServer([STANDUP]);
    renderApp();
    expect(await screen.findByText("Standup")).toBeInTheDocument();
    await goOffline();
    expect(await screen.findByRole("alert")).toHaveTextContent(OFFLINE);
    for (const add of screen.getAllByRole("button", { name: /^Add event/ })) expect(add).toBeEnabled();
  });

  test("a save that cannot reach the server keeps the form and the typed text and says so", async () => {
    useServer([STANDUP]);
    renderApp();
    await userEvent.click(await screen.findByRole("button", { name: /Standup/ }));
    const form = screen.getByRole("dialog", { name: "Edit event" });
    await goOffline();
    const title = within(form).getByRole("textbox", { name: "Title" });
    await userEvent.clear(title);
    await userEvent.type(title, "My draft");
    server.failNext("network");
    await userEvent.click(within(form).getByRole("button", { name: "Save event" }));

    expect(await within(form).findByRole("alert")).toHaveTextContent('Couldn\'t save "My draft". Check your connection and try again.');
    expect(title).toHaveValue("My draft");
    expect(server.writes()).toEqual([]);
  });

  test("a delete that cannot reach the server keeps the dialog and says so", async () => {
    useServer([STANDUP]);
    renderApp();
    await userEvent.click(await screen.findByRole("button", { name: /Standup/ }));
    await goOffline();
    await userEvent.click(within(screen.getByRole("dialog", { name: "Edit event" })).getByRole("button", { name: "Delete event" }));
    const confirm = screen.getByRole("dialog", { name: "Delete this event?" });
    server.failNext("network");
    await userEvent.click(within(confirm).getByRole("button", { name: "Delete event" }));

    expect(await within(confirm).findByRole("alert")).toHaveTextContent('Couldn\'t delete "Standup". Check your connection and try again.');
    expect(server.events()).toHaveLength(1);
  });
});

describe("offline change list", () => {
  /** Fails every change log read while `down` is true; event reads answer as usual. */
  function useServerWithLogDown() {
    useServer([STANDUP]);
    const log = { down: true };
    const answer = server.fetch;
    vi.stubGlobal("fetch", async (...args: Parameters<typeof fetch>) => {
      if (log.down && String(args[0]).includes("change-log")) throw new TypeError("Failed to fetch");
      return answer(...args);
    });
    return log;
  }

  test("the Changes tab opened with no connection says so once and offers Retry, and Retry recovers", async () => {
    setViewportWidth(390);
    window.history.replaceState(null, "", "/changes");
    useServer([STANDUP]);
    const answer = server.fetch;
    let isDown = true;
    vi.stubGlobal("fetch", async (...args: Parameters<typeof fetch>) => {
      if (isDown) throw new TypeError("Failed to fetch");
      return answer(...args);
    });
    renderApp();

    const banner = await screen.findByRole("alert");
    expect(banner).toHaveTextContent(OFFLINE);
    expect(screen.getAllByText(OFFLINE)).toHaveLength(1);
    expect(screen.queryByText("Could not load the changes.")).toBeNull();

    isDown = false;
    await userEvent.click(within(banner).getByRole("button", { name: "Retry" }));
    expect(await screen.findByText(/No changes yet/)).toBeInTheDocument();
    await waitFor(() => expect(screen.queryByRole("alert")).toBeNull());
  });

  test("a change log that alone cannot be read shows the offline message once, and the banner's Retry recovers it", async () => {
    const log = useServerWithLogDown();
    renderApp();
    const panel = await screen.findByRole("complementary", { name: "Recent changes" });
    const banner = await screen.findByRole("alert");
    expect(banner).toHaveTextContent(OFFLINE);
    expect(screen.getAllByText(OFFLINE)).toHaveLength(1);
    expect(screen.getByText("Refresh failed")).toBeInTheDocument();

    log.down = false;
    await userEvent.click(within(banner).getByRole("button", { name: "Retry" }));
    expect(await within(panel).findByText(/No changes yet/)).toBeInTheDocument();
    await waitFor(() => expect(screen.queryByRole("alert")).toBeNull());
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
    await server.fetchAs("bob")("/api/events/1", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title, category: "task", start: STANDUP.start, end: STANDUP.end, allDay: false, version }),
    });
  }

  async function typeTitleAndSave(form: HTMLElement, text: string) {
    const title = within(form).getByRole("textbox", { name: "Title" });
    await userEvent.clear(title);
    await userEvent.type(title, text);
    await userEvent.click(within(form).getByRole("button", { name: "Save event" }));
  }

  test("a 409 keeps the draft, Reload their version shows the latest with the old text, and saving again works", async () => {
    const form = await openStandup();
    await otherPersonSaves("Changed by bob", 1);
    await typeTitleAndSave(form, "My draft");

    const clash = await within(form).findByRole("alert");
    expect(clash).toHaveTextContent("bob changed this event just now. Reload to see their version.");
    expect(within(form).getByRole("textbox", { name: "Title" })).toHaveValue("My draft");

    await userEvent.click(within(clash).getByRole("button", { name: "Reload their version" }));
    await waitFor(() => expect(within(form).getByRole("textbox", { name: "Title" })).toHaveValue("Changed by bob"));
    expect(within(form).queryByRole("alert")).toBeNull();
    expect(within(form).getByRole("group", { name: "Your earlier text" })).toHaveTextContent("Title: My draft");
    const earlier = within(form).getByRole("group", { name: "Your earlier text" });
    expect(earlier).toHaveTextContent("Date: Monday 4 March");
    expect(earlier).toHaveTextContent("Time: 09:00");
    expect(earlier).toHaveTextContent("Category: meeting");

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
    expect(await within(form).findByRole("alert")).toHaveTextContent("bob changed this event");
    expect(within(form).getByRole("textbox", { name: "Title" })).toHaveValue("Draft two");
    await userEvent.click(within(form).getByRole("button", { name: "Reload their version" }));
    await waitFor(() => expect(within(form).getByRole("textbox", { name: "Title" })).toHaveValue("Bob two"));
    expect(within(form).getByRole("group", { name: "Your earlier text" })).toHaveTextContent("Title: Draft two");
  });

  test("a deleted event says so, offers no reload, keeps the text and can be closed", async () => {
    const form = await openStandup();
    await server.fetchAs("bob")("/api/events/1", {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ version: 1 }),
    });
    await typeTitleAndSave(form, "My draft");

    const clash = await within(form).findByRole("alert");
    expect(clash).toHaveTextContent("deleted");
    expect(within(form).queryByRole("button", { name: "Reload their version" })).toBeNull();
    expect(within(form).getByRole("textbox", { name: "Title" })).toHaveValue("My draft");
    expect(within(form).getByRole("button", { name: "Save event" })).toBeDisabled();
    expect(within(form).getByRole("button", { name: width < 640 ? "Delete" : "Delete event" })).toBeDisabled();

    await userEvent.click(within(form).getByRole("button", { name: "Cancel" }));
    expect(screen.queryByRole("dialog", { name: "Edit event" })).toBeNull();
    await waitFor(() => expect(within(screen.getByRole("main")).queryByText("Standup")).toBeNull());
  });

  test("a reload that finds the event deleted switches to the deleted message", async () => {
    const form = await openStandup();
    await otherPersonSaves("Changed by bob", 1);
    await typeTitleAndSave(form, "My draft");
    const reload = await within(form).findByRole("button", { name: "Reload their version" });
    await server.fetchAs("bob")("/api/events/1", {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ version: 2 }),
    });
    await userEvent.click(reload);
    expect(await within(form).findByRole("alert")).toHaveTextContent("deleted");
    expect(within(form).queryByRole("button", { name: "Reload their version" })).toBeNull();
    expect(within(form).getByRole("textbox", { name: "Title" })).toHaveValue("My draft");
  });
});
