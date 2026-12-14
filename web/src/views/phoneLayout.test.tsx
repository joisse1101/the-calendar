import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { createMockServer } from "../api/mockServer";
import { CalendarApp } from "../editing/CalendarApp";
import { setViewportWidth } from "../test/mockViewport";
import { TestSession } from "../test/session";

function at(day: number, hour: number): string {
  return new Date(2030, 2, day, hour).toISOString();
}

let requests = 0;

beforeEach(() => {
  window.history.replaceState(null, "", "/");
  setViewportWidth(390);
  const server = createMockServer([
    { title: "Late review", start: at(4, 16), end: at(4, 17) },
    { title: "Standup", start: at(4, 9), end: at(4, 10) },
    { title: "Lunch", start: at(5, 12), end: at(5, 13) },
  ]);
  requests = 0;
  vi.stubGlobal("fetch", (...args: Parameters<typeof fetch>) => {
    requests += 1;
    return server.fetch(...args);
  });
});

afterEach(() => {
  vi.unstubAllGlobals();
  setViewportWidth(1280);
  window.history.replaceState(null, "", "/");
});

function renderPhone() {
  render(<CalendarApp initialDate={new Date(2030, 2, 4)} initialView="month" />, { wrapper: TestSession });
}

/** The grid's button for a day, whose name may end in its event count. */
function dayButton(date: string) {
  return within(screen.getByRole("grid")).getByRole("button", { name: new RegExp(`^${date}`) });
}

function cellOf(button: HTMLElement) {
  return button.closest("[role=gridcell]");
}

describe("phone Calendar tab", () => {
  test("tapping a day lists that day's events in time order", async () => {
    renderPhone();
    await screen.findByRole("grid", { name: "March 2030" });
    const monday = dayButton("Monday, March 4, 2030");
    expect(monday).toHaveAccessibleName("Monday, March 4, 2030, 2 events, for Everyone");
    expect(cellOf(monday)).toHaveAttribute("aria-selected", "true");
    const list = screen.getByRole("list", { name: "Events on Monday, March 4, 2030" });
    const titles = within(list).getAllByRole("button").map((b) => b.textContent);
    expect(titles[0]).toContain("Standup");
    expect(titles[1]).toContain("Late review");

    await userEvent.click(dayButton("Tuesday, March 5, 2030"));
    expect(cellOf(dayButton("Tuesday, March 5, 2030"))).toHaveAttribute("aria-selected", "true");
    expect(cellOf(dayButton("Monday, March 4, 2030"))).toHaveAttribute("aria-selected", "false");
    expect(screen.getByRole("heading", { level: 2, name: "Tuesday 5 March" })).toBeInTheDocument();
    expect(screen.getByText("1 event")).toBeInTheDocument();
    const tuesday = screen.getByRole("list", { name: "Events on Tuesday, March 5, 2030" });
    expect(within(tuesday).getByRole("button", { name: /Lunch/ })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Add event on 5 Mar" })).toBeInTheDocument();
  });

  test("the month grid has weekday headers, a dot per event and arrow key movement", async () => {
    renderPhone();
    const grid = await screen.findByRole("grid", { name: "March 2030" });
    expect(within(grid).getAllByRole("columnheader").map((c) => c.textContent)).toEqual(["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"]);
    expect(within(grid).getAllByRole("gridcell")).toHaveLength(35);
    const monday = dayButton("Monday, March 4, 2030");
    expect(monday.querySelectorAll(".phone-calendar__dot")).toHaveLength(2);

    monday.focus();
    await userEvent.keyboard("{ArrowRight}{ArrowDown}");
    expect(dayButton("Tuesday, March 12, 2030")).toHaveFocus();
    await userEvent.keyboard("{Enter}");
    expect(cellOf(dayButton("Tuesday, March 12, 2030"))).toHaveAttribute("aria-selected", "true");
  });

  test("a day with no events shows the empty line and only the footer add control", async () => {
    renderPhone();
    await screen.findByRole("grid");
    await userEvent.click(dayButton("Wednesday, March 6, 2030"));
    expect(screen.getByText("Nothing planned for this day.")).toBeInTheDocument();
    expect(screen.getAllByRole("button", { name: /^Add event/ })).toEqual([screen.getByRole("button", { name: "Add event on 6 Mar" })]);
  });

  test("Week shows one row, titled without the year, and the arrows move a week", async () => {
    renderPhone();
    await screen.findByRole("grid");
    expect(screen.getByRole("radio", { name: "Month" })).toHaveAttribute("aria-checked", "true");
    await userEvent.click(screen.getByRole("radio", { name: "Week" }));
    expect(screen.getByRole("heading", { level: 1, name: "4 to 10 Mar" })).toBeInTheDocument();
    expect(within(await screen.findByRole("grid")).getAllByRole("gridcell")).toHaveLength(7);
    expect(window.location.search).toContain("view=week");

    await userEvent.click(screen.getByRole("button", { name: "Next" }));
    expect(await screen.findByRole("heading", { level: 1, name: "11 to 17 Mar" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 2, name: "Monday 11 March" })).toBeInTheDocument();
  });

  test("the day view shows the month and stays the chosen view", async () => {
    render(<CalendarApp initialDate={new Date(2030, 2, 4)} initialView="day" />, { wrapper: TestSession });
    expect(await screen.findByRole("grid", { name: "March 2030" })).toBeInTheDocument();
    expect(screen.getByRole("radio", { name: "Month" })).toHaveAttribute("aria-checked", "true");
    expect(window.location.search).toContain("view=day");
  });

  test("the header holds the title and period controls, and the device name and Dark sit below it", async () => {
    renderPhone();
    await screen.findByRole("grid");
    const header = screen.getByRole("banner");
    expect(within(header).getAllByRole("button").map((b) => b.getAttribute("aria-label") ?? b.textContent)).toEqual(["Previous", "Next", "Today"]);
    expect(screen.getByText("This device:")).toBeInTheDocument();
    const dark = screen.getByRole("switch", { name: "Dark" });
    expect(dark.closest(".device-strip")).not.toBeNull();
    await userEvent.click(dark);
    expect(dark).toHaveAttribute("aria-checked", "true");
    expect(document.documentElement).toHaveAttribute("data-theme", "dark");
    await userEvent.click(dark);
    expect(document.documentElement).toHaveAttribute("data-theme", "light");
  });

  test("one request reads the data, as at desktop width", async () => {
    renderPhone();
    await screen.findByRole("grid");
    expect(requests).toBeLessThanOrEqual(2); // events and change log
  });
});

describe("phone people", () => {
  function renderEvents(events: Parameters<typeof createMockServer>[0]) {
    vi.stubGlobal("fetch", createMockServer(events).fetch);
    renderPhone();
  }

  async function mondayDots() {
    const monday = await screen.findByRole("button", { name: /^Monday, March 4, 2030, / });
    return { monday, dots: [...monday.querySelectorAll<HTMLElement>(".phone-calendar__dot")] };
  }

  test("a dot takes its person's colour, splits when shared and is long for Everyone", async () => {
    renderEvents([
      { title: "Swim", start: at(4, 9), end: at(4, 10), people: [2] },
      { title: "Lunch", start: at(4, 12), end: at(4, 13), people: [1, 3] },
      { title: "Dinner", start: at(4, 18), end: at(4, 19) },
    ]);
    const { monday, dots } = await mondayDots();
    expect(dots.map((dot) => dot.className)).toEqual([
      "phone-calendar__dot p1",
      "phone-calendar__dot",
      "phone-calendar__dot phone-calendar__dot--everyone p-all",
    ]);
    expect(dots[1].style.background).toBe("conic-gradient(var(--editor-0) 0deg 180deg, var(--editor-2) 180deg 360deg)");
    expect(monday).toHaveAccessibleName("Monday, March 4, 2030, 3 events, for bob, alice, carol, Everyone");
  });

  test("a full day shows the dots that fit and counts the rest", async () => {
    renderEvents([9, 10, 11, 12, 13].map((hour) => ({ title: `Event ${hour}`, start: at(4, hour), end: at(4, hour + 1), people: [1] })));
    const { monday, dots } = await mondayDots();
    expect(dots).toHaveLength(3);
    expect(monday.querySelector(".phone-calendar__more")).toHaveTextContent("+2");
    expect(monday).toHaveAccessibleName("Monday, March 4, 2030, 5 events, for alice");
  });

  test("a timed event that spans days keeps a dot on each of them", async () => {
    renderEvents([{ title: "Night shift", start: at(4, 22), end: at(5, 6), people: [2] }]);
    for (const day of ["Monday, March 4, 2030", "Tuesday, March 5, 2030"]) {
      const button = await screen.findByRole("button", { name: `${day}, 1 event, for bob` });
      expect(button.querySelectorAll(".phone-calendar__dot")).toHaveLength(1);
    }
  });

  test("the day list stacks each chip with the time and names, and shows no editor badge", async () => {
    renderEvents([{ title: "Lunch", start: at(4, 12), end: at(4, 13), people: [1, 2] }]);
    const list = await screen.findByRole("list", { name: "Events on Monday, March 4, 2030" });
    const button = within(list).getByRole("button", { name: "Lunch, 12:00, alice, bob" });
    expect(button.querySelector(".event-chip--stacked .event-chip__time")).toHaveTextContent("12:00 · alice, bob");
    expect(list.querySelector(".editor-badge")).toBeNull();
  });
});

describe("phone people filter", () => {
  beforeEach(() => {
    vi.stubGlobal(
      "fetch",
      createMockServer([
        { title: "Swim", start: at(4, 9), end: at(4, 10), people: [1] },
        { title: "Football", start: at(4, 11), end: at(4, 12), people: [2] },
      ]).fetch,
    );
  });

  afterEach(() => {
    window.localStorage.clear();
  });

  const opener = () => screen.getByRole("button", { name: /^Showing:/ });

  test("the button beside the view choice says Everyone and opens Whose calendar", async () => {
    renderPhone();
    await screen.findByRole("button", { name: /^Swim,/ });
    expect(opener()).toHaveAccessibleName("Showing: Everyone");
    expect(opener().closest(".calendar-page__tools")?.querySelector(".view-selector")).not.toBeNull();

    await userEvent.click(opener());

    const sheet = within(screen.getByRole("dialog", { name: "Whose calendar" }));
    expect(sheet.getByRole("group", { name: "Show events for" })).toBeInTheDocument();
    expect(sheet.getByRole("button", { name: "Done" })).toHaveClass("button--primary");
  });

  test("choosing a name and pressing Done filters the list and the dots, and returns focus", async () => {
    renderPhone();
    await screen.findByRole("button", { name: /^Swim,/ });
    await userEvent.click(opener());
    const sheet = within(screen.getByRole("dialog"));
    // From Everyone, pressing the other names leaves bob.
    await userEvent.click(sheet.getByRole("button", { name: "alice" }));
    await userEvent.click(sheet.getByRole("button", { name: "carol" }));

    await userEvent.click(sheet.getByRole("button", { name: "Done" }));

    expect(screen.queryByRole("dialog")).toBeNull();
    expect(opener()).toHaveAccessibleName("Showing: bob");
    expect(opener()).toHaveFocus();
    expect(screen.queryByRole("button", { name: /^Swim,/ })).toBeNull();
    expect(screen.getByRole("button", { name: /^Football,/ })).toBeInTheDocument();
    expect(dayButton("Monday, March 4, 2030")).toHaveAccessibleName("Monday, March 4, 2030, 1 event, for bob");
    expect(screen.getByText("1 event")).toBeInTheDocument();
  });

  test("Escape closes the sheet", async () => {
    renderPhone();
    await screen.findByRole("button", { name: /^Swim,/ });
    await userEvent.click(opener());

    await userEvent.keyboard("{Escape}");

    expect(screen.queryByRole("dialog")).toBeNull();
    expect(opener()).toHaveFocus();
  });
});

describe("phone tab bar", () => {
  test("shows Calendar and Changes tabs, marks the current one and switches route", async () => {
    renderPhone();
    const nav = await screen.findByRole("navigation", { name: "Main" });
    const calendar = within(nav).getByRole("link", { name: "Calendar" });
    const changes = within(nav).getByRole("link", { name: "Changes" });
    expect(calendar).toHaveAttribute("href", "/");
    expect(changes).toHaveAttribute("href", "/changes");
    expect(calendar).toHaveAttribute("aria-current", "page");
    expect(changes).not.toHaveAttribute("aria-current");

    await userEvent.click(changes);
    expect(window.location.pathname).toBe("/changes");
    expect(changes).toHaveAttribute("aria-current", "page");
    expect(calendar).not.toHaveAttribute("aria-current");
    expect(screen.getByRole("heading", { level: 1, name: "Recent changes" })).toBeInTheDocument();
    expect(screen.getByRole("switch", { name: "Dark" })).toBeInTheDocument();
    expect(screen.queryByRole("radiogroup")).toBeNull();
    expect(screen.queryByRole("button", { name: /^Showing:/ })).toBeNull();
    expect(screen.getByText("This device:")).toBeInTheDocument();

    await userEvent.click(calendar);
    expect(window.location.pathname).toBe("/");
    expect(calendar).toHaveAttribute("aria-current", "page");
  });

  test("a reload on /changes marks the Changes tab current", async () => {
    window.history.replaceState(null, "", "/changes");
    renderPhone();
    const nav = await screen.findByRole("navigation", { name: "Main" });
    expect(within(nav).getByRole("link", { name: "Changes" })).toHaveAttribute("aria-current", "page");
  });

  test("the tab bar is not rendered at tablet and desktop widths", async () => {
    setViewportWidth(768);
    renderPhone();
    await screen.findByRole("grid");
    expect(screen.queryByRole("navigation", { name: "Main" })).toBeNull();
    expect(screen.queryByRole("switch", { name: "Dark" })).toBeNull();
  });
});
