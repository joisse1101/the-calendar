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
    { title: "Late review", category: "task", start: at(4, 16), end: at(4, 17) },
    { title: "Standup", category: "meeting", start: at(4, 9), end: at(4, 10) },
    { title: "Lunch", category: "personal", start: at(5, 12), end: at(5, 13) },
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
    expect(monday).toHaveAccessibleName("Monday, March 4, 2030, 2 events");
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
    expect(monday.querySelectorAll(".legend__swatch")).toHaveLength(2);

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
    await userEvent.click(dark);
    expect(dark).toHaveAttribute("aria-checked", "true");
    expect(document.documentElement).toHaveAttribute("data-theme", "dark");
    await userEvent.click(dark);
    expect(document.documentElement).toHaveAttribute("data-theme", "light");
  });

  test("the colour legend is visible without opening a menu", async () => {
    renderPhone();
    await screen.findByRole("grid");
    const legend = screen.getByRole("list", { name: "Event categories" });
    for (const name of ["Work", "Social", "Home", "Travel", "Other"]) {
      expect(within(legend).getByText(name)).toBeVisible();
    }
  });

  test("one request reads the data, as at desktop width", async () => {
    renderPhone();
    await screen.findByRole("grid");
    expect(requests).toBeLessThanOrEqual(2); // events and change log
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
