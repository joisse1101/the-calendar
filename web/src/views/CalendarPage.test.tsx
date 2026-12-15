import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { createMockServer, type MockServer } from "../api/mockServer";
import { PEOPLE_FILTER_KEY } from "../hooks/usePeopleFilter";
import type { Session } from "../session/SessionContext";
import { TEST_SESSION, TestSession } from "../test/session";
import { CalendarPage, type CalendarPageProps } from "./CalendarPage";

function at(month: number, day: number, hour: number): string {
  return new Date(2030, month - 1, day, hour).toISOString();
}

let server: MockServer;

beforeEach(() => {
  server = createMockServer([
    { title: "Standup with alice", start: at(3, 4, 9), end: at(3, 4, 10) },
    { title: "Review with bob", start: at(3, 6, 14), end: at(3, 6, 15) },
    { title: "April fair", start: at(4, 2, 9), end: at(4, 2, 10) },
  ]);
  vi.stubGlobal("fetch", server.fetch);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("CalendarPage", () => {
  test("shows a loading status and then the month with its events", async () => {
    const release = server.stallNext();
    render(<CalendarPage initialDate={new Date(2030, 2, 4)} />);
    expect(screen.getByRole("status")).toHaveTextContent("Loading");
    expect(screen.queryByRole("grid")).toBeNull();
    release();
    expect(await screen.findByRole("grid", { name: "March 2030" })).toBeInTheDocument();
    expect(screen.queryByRole("status")).toBeNull();
    expect(screen.getByText("Standup with alice")).toBeInTheDocument();
    expect(screen.getByText("Review with bob")).toBeInTheDocument();
  });

  test("choosing a day in the month view and selecting Day opens that date", async () => {
    render(<CalendarPage initialDate={new Date(2030, 2, 4)} />);
    await userEvent.click(await screen.findByRole("gridcell", { name: "Wednesday, March 6, 2030" }));
    await userEvent.click(screen.getByRole("radio", { name: "Day" }));
    expect(await screen.findByRole("heading", { name: "6 March 2030", level: 1 })).toBeInTheDocument();
    expect(screen.getByText("Review with bob")).toBeInTheDocument();
    expect(screen.queryByText("Standup with alice")).toBeNull();
  });

  test("previous, next and today move the period and keep the view", async () => {
    render(<CalendarPage initialDate={new Date(2030, 2, 4)} initialView="day" />);
    expect(await screen.findByRole("heading", { name: "4 March 2030", level: 1 })).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Next" }));
    expect(await screen.findByRole("heading", { name: "5 March 2030", level: 1 })).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Previous" }));
    await userEvent.click(screen.getByRole("button", { name: "Previous" }));
    expect(await screen.findByRole("heading", { name: "3 March 2030", level: 1 })).toBeInTheDocument();
    await userEvent.click(screen.getByRole("radio", { name: "Month" }));
    await userEvent.click(screen.getByRole("button", { name: "Next" }));
    expect(await screen.findByRole("grid", { name: "April 2030" })).toBeInTheDocument();
    expect(screen.getByText("April fair")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Today" }));
    const monthName = new Intl.DateTimeFormat("en-US", { month: "long", year: "numeric" }).format(new Date());
    expect(await screen.findByRole("grid", { name: monthName })).toBeInTheDocument();
  });

  test("titles each view's period and shows the selected day with its event count", async () => {
    render(<CalendarPage initialDate={new Date(2030, 2, 4)} />);
    expect(await screen.findByRole("heading", { name: "March 2030", level: 1 })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Monday 4 March", level: 2 })).toBeInTheDocument();
    expect(screen.getByText("1 event")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("gridcell", { name: "Tuesday, March 5, 2030" }));
    expect(screen.getByRole("heading", { name: "Tuesday 5 March", level: 2 })).toBeInTheDocument();
    expect(screen.getByText("Nothing planned")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("radio", { name: "Week" }));
    expect(screen.getByRole("heading", { name: "4 to 10 Mar 2030", level: 1 })).toBeInTheDocument();
  });

  test("a week that starts in another month names both months", async () => {
    render(<CalendarPage initialDate={new Date(2030, 3, 1)} initialView="week" />);
    expect(screen.getByRole("heading", { level: 1, name: "1 to 7 Apr 2030" })).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Previous" }));
    expect(screen.getByRole("heading", { level: 1, name: "25 to 31 Mar 2030" })).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Previous" }));
    await userEvent.click(screen.getByRole("button", { name: "Previous" }));
    await userEvent.click(screen.getByRole("button", { name: "Previous" }));
    await userEvent.click(screen.getByRole("button", { name: "Previous" }));
    expect(screen.getByRole("heading", { level: 1, name: "25 Feb to 3 Mar 2030" })).toBeInTheDocument();
  });

  test("+N more opens that day in the day view", async () => {
    for (const hour of [11, 12, 13, 14]) {
      server.seed({ title: `Extra ${hour}`, start: at(3, 4, hour), end: at(3, 4, hour + 1) });
    }
    render(<CalendarPage initialDate={new Date(2030, 2, 6)} />);
    await userEvent.click(await screen.findByRole("button", { name: "+2 more" }));
    expect(screen.getByRole("radio", { name: "Day" })).toHaveAttribute("aria-checked", "true");
    expect(screen.getByRole("heading", { level: 1, name: "4 March 2030" })).toBeInTheDocument();
    expect(await screen.findByText("Extra 14")).toBeInTheDocument();
  });

  test("the week view shows the chosen week", async () => {
    render(<CalendarPage initialDate={new Date(2030, 2, 4)} initialView="week" />);
    const list = await screen.findByRole("list", { name: "Events on Wednesday, March 6, 2030" });
    expect(within(list).getByText("Review with bob")).toBeInTheDocument();
  });

  test("a failed fetch shows an error with Retry and no events, and Retry loads them", async () => {
    server.failNext(500);
    render(<CalendarPage initialDate={new Date(2030, 2, 4)} />);
    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent("Could not load events");
    expect(screen.queryByText("Standup with alice")).toBeNull();
    expect(screen.queryByRole("grid")).toBeNull();
    await userEvent.click(within(alert).getByRole("button", { name: "Retry" }));
    expect(await screen.findByText("Standup with alice")).toBeInTheDocument();
    expect(screen.queryByRole("alert")).toBeNull();
  });

  test("a move to an unread range keeps the grid, with no events and no count, while it loads", async () => {
    // The May grid starts on 29 April, so an event left over from April would show in it.
    server.seed({ title: "April close", start: at(4, 30, 9), end: at(4, 30, 10) });
    render(<CalendarPage initialDate={new Date(2030, 3, 30)} />);
    expect(await screen.findByText("April close")).toBeInTheDocument();
    server.stallNext();

    await userEvent.click(screen.getByRole("button", { name: "Next" }));

    expect(screen.getByRole("grid", { name: "May 2030" })).toBeInTheDocument();
    expect(screen.queryByText("April close")).toBeNull();
    expect(screen.queryByText(/^(\d+ events?|Nothing planned)$/)).toBeNull();
  });

  test("the week view does not call an unread week empty", async () => {
    render(<CalendarPage initialDate={new Date(2030, 2, 4)} initialView="week" />);
    expect(await screen.findByText("Standup with alice")).toBeInTheDocument();
    server.stallNext();

    await userEvent.click(screen.getByRole("button", { name: "Next" }));

    expect(screen.getByRole("list", { name: "Events on Monday, March 11, 2030" })).toBeInTheDocument();
    expect(screen.queryByText("Nothing planned this week.")).toBeNull();
  });

  test("a failed read of an unread range shows the alert and no events of the previous one", async () => {
    server.seed({ title: "April close", start: at(4, 30, 9), end: at(4, 30, 10) });
    render(<CalendarPage initialDate={new Date(2030, 3, 30)} />);
    expect(await screen.findByText("April close")).toBeInTheDocument();
    server.failNext(500);

    await userEvent.click(screen.getByRole("button", { name: "Next" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("Could not load events");
    expect(screen.getByRole("grid", { name: "May 2030" })).toBeInTheDocument();
    expect(screen.queryByText("April close")).toBeNull();
  });

  test("after a move to another month exactly one day is in the tab order", async () => {
    render(<CalendarPage initialDate={new Date(2030, 2, 4)} />);
    expect(await screen.findByText("Standup with alice")).toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: "Next" }));
    expect(await screen.findByText("April fair")).toBeInTheDocument();

    const tabStops = screen.getAllByRole("gridcell").filter((cell) => cell.getAttribute("tabindex") === "0");
    expect(tabStops.map((cell) => cell.getAttribute("aria-label"))).toEqual(["Thursday, April 4, 2030"]);
  });

  test("a later load is announced while it runs and no longer after it", async () => {
    render(<CalendarPage initialDate={new Date(2030, 2, 4)} />);
    expect(await screen.findByText("Standup with alice")).toBeInTheDocument();
    const release = server.stallNext();

    await userEvent.click(screen.getByRole("button", { name: "Next" }));
    expect(screen.getByRole("status")).toHaveTextContent("Loading events");

    release();
    expect(await screen.findByText("April fair")).toBeInTheDocument();
    expect(screen.queryByRole("status")).toBeNull();
  });

  test("a range seen before shows its events at once, with no loading status", async () => {
    render(<CalendarPage initialDate={new Date(2030, 2, 4)} />);
    expect(await screen.findByText("Standup with alice")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Next" }));
    expect(await screen.findByText("April fair")).toBeInTheDocument();
    server.stallNext();

    await userEvent.click(screen.getByRole("button", { name: "Previous" }));

    expect(screen.getByText("Standup with alice")).toBeInTheDocument();
    expect(screen.queryByRole("status")).toBeNull();
  });

  test("passes the selected event and the add date to the callbacks", async () => {
    const onSelectEvent = vi.fn();
    const onAddEvent = vi.fn();
    render(<CalendarPage initialDate={new Date(2030, 2, 4)} initialView="day" onSelectEvent={onSelectEvent} onAddEvent={onAddEvent} />);
    await userEvent.click(await screen.findByRole("button", { name: /Standup with alice/ }));
    expect(onSelectEvent).toHaveBeenCalledWith(expect.objectContaining({ title: "Standup with alice" }));
    await userEvent.click(screen.getByRole("button", { name: "Add event" }));
    expect(onAddEvent).toHaveBeenCalledWith(new Date(2030, 2, 4));
  });
});

describe("CalendarPage people filter", () => {
  /** Monday 4 March: one event for Everyone, one for alice, one for bob. Tuesday: one for carol. */
  beforeEach(() => {
    server = createMockServer([
      { title: "Family dinner", start: at(3, 4, 18), end: at(3, 4, 19) },
      { title: "Swim", start: at(3, 4, 9), end: at(3, 4, 10), people: [1] },
      { title: "Football", start: at(3, 4, 11), end: at(3, 4, 12), people: [2] },
      { title: "Choir", start: at(3, 5, 9), end: at(3, 5, 10), people: [3] },
    ]);
    vi.stubGlobal("fetch", server.fetch);
  });

  afterEach(() => {
    window.localStorage.clear();
    vi.restoreAllMocks();
  });

  function renderFiltered(props: Partial<CalendarPageProps> = {}, session: Session = TEST_SESSION) {
    return render(
      <TestSession session={session}>
        <CalendarPage initialDate={new Date(2030, 2, 4)} {...props} />
      </TestSession>,
    );
  }

  const bar = () => within(screen.getByRole("group", { name: "Showing" }));
  const press = (name: string) => userEvent.click(bar().getByRole("button", { name }));
  const shown = (title: string) => screen.queryByRole("button", { name: new RegExp(`^${title},`) }) !== null;
  const shownTitles = () => ["Family dinner", "Swim", "Football", "Choir"].filter(shown);
  const loaded = () => screen.findByRole("button", { name: /^Family dinner,/ });

  test("draws the Showing picker above the selected day, on Everyone", async () => {
    renderFiltered();
    await loaded();
    const group = screen.getByRole("group", { name: "Showing" });
    const heading = screen.getByRole("heading", { level: 2, name: "Monday 4 March" });
    expect(group.compareDocumentPosition(heading) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(bar().getByRole("button", { name: "Everyone" })).toHaveAttribute("aria-pressed", "true");
  });

  test("shows Everyone's events and those naming a chosen person, and the count follows", async () => {
    renderFiltered();
    await loaded();
    expect(shownTitles()).toEqual(["Family dinner", "Swim", "Football", "Choir"]);
    expect(screen.getByText("3 events")).toBeInTheDocument();

    await press("Just me");

    expect(shownTitles()).toEqual(["Family dinner", "Swim"]);
    expect(screen.getByText("2 events")).toBeInTheDocument();
  });

  test("says Nothing planned when the filter hides every event of the selected day", async () => {
    renderFiltered();
    await loaded();
    await press("Just me");

    await userEvent.click(screen.getByRole("gridcell", { name: "Tuesday, March 5, 2030" }));

    expect(screen.getByText("Nothing planned")).toBeInTheDocument();
  });

  test("the week view calls a week empty when the filter hides all of it", async () => {
    server = createMockServer([{ title: "Choir", start: at(3, 5, 9), end: at(3, 5, 10), people: [3] }]);
    vi.stubGlobal("fetch", server.fetch);
    renderFiltered({ initialView: "week" });
    await screen.findByRole("button", { name: /^Choir,/ });

    await press("Just me");

    expect(screen.getByText("Nothing planned this week.")).toBeInTheDocument();
  });

  test("changing the filter reads nothing, and the callback still gets every id", async () => {
    const requests = vi.fn(server.fetch);
    vi.stubGlobal("fetch", requests);
    const onShownEventsChange = vi.fn();
    renderFiltered({ onShownEventsChange });
    await loaded();
    const readsBefore = requests.mock.calls.length;

    await press("Just me");

    expect(requests).toHaveBeenCalledTimes(readsBefore);
    expect(onShownEventsChange.mock.lastCall?.[0]).toHaveLength(4);
  });

  test("remembers the choice after a remount", async () => {
    const first = renderFiltered();
    await loaded();
    await press("Just me");
    first.unmount();

    renderFiltered();
    await loaded();

    expect(window.localStorage.getItem(PEOPLE_FILTER_KEY)).toBe("[1]");
    expect(bar().getByRole("button", { name: "Just me" })).toHaveAttribute("aria-pressed", "true");
    expect(shownTitles()).toEqual(["Family dinner", "Swim"]);
  });

  test("drops remembered ids that are disabled or unknown", async () => {
    window.localStorage.setItem(PEOPLE_FILTER_KEY, "[1,2,9]");
    const names = TEST_SESSION.names.map((entry) => (entry.id === 2 ? { ...entry, isDisabled: true } : entry));
    renderFiltered({}, { ...TEST_SESSION, names });
    await loaded();
    expect(shownTitles()).toEqual(["Family dinner", "Swim"]);
  });

  test.each([
    ["the only remembered name is disabled", "[2]"],
    ["every name is remembered", "[1,3]"],
    ["the record is unreadable", "not json"],
  ])("is Everyone when %s", async (_case, stored) => {
    window.localStorage.setItem(PEOPLE_FILTER_KEY, stored);
    const names = TEST_SESSION.names.map((entry) => (entry.id === 2 ? { ...entry, isDisabled: true } : entry));
    renderFiltered({}, { ...TEST_SESSION, names });
    await loaded();
    expect(bar().getByRole("button", { name: "Everyone" })).toHaveAttribute("aria-pressed", "true");
    expect(shownTitles()).toEqual(["Family dinner", "Swim", "Football", "Choir"]);
  });

  test("still filters for the visit when storage throws", async () => {
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new Error("blocked");
    });
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("blocked");
    });
    renderFiltered();
    await loaded();

    await press("Just me");

    expect(shownTitles()).toEqual(["Family dinner", "Swim"]);
  });
});

describe("CalendarPage unknown people", () => {
  test("asks for the session again once for each id it does not know, across reads", async () => {
    const stranger = createMockServer([
      { title: "First", start: at(3, 4, 9), end: at(3, 4, 10), people: [9] },
      { title: "Second", start: at(3, 5, 9), end: at(3, 5, 10), people: [1, 9] },
    ]);
    vi.stubGlobal("fetch", stranger.fetch);
    const refresh = vi.fn();
    render(
      <TestSession session={{ ...TEST_SESSION, refresh }}>
        <CalendarPage initialDate={new Date(2030, 2, 4)} />
      </TestSession>,
    );
    expect(await screen.findByRole("button", { name: "First, 09:00 to 10:00, Someone" })).toBeInTheDocument();
    expect(refresh).toHaveBeenCalledTimes(1);

    await userEvent.click(screen.getByRole("button", { name: "Next" }));
    await screen.findByRole("grid", { name: "April 2030" });
    await userEvent.click(screen.getByRole("button", { name: "Previous" }));
    expect(await screen.findByRole("button", { name: "Second, 09:00 to 10:00, alice, Someone" })).toBeInTheDocument();
    expect(refresh).toHaveBeenCalledTimes(1);
  });

  test("does not ask when every id is known", async () => {
    const refresh = vi.fn();
    render(
      <TestSession session={{ ...TEST_SESSION, refresh }}>
        <CalendarPage initialDate={new Date(2030, 2, 4)} />
      </TestSession>,
    );
    await screen.findByRole("button", { name: /^Standup with alice/ });
    expect(refresh).not.toHaveBeenCalled();
  });
});

