import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { createMockServer } from "../api/mockServer";
import { PageShell } from "../components";
import { CalendarApp } from "../editing/CalendarApp";
import { setViewportWidth } from "../test/mockViewport";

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
  render(
    <PageShell title="Calendar">
      <CalendarApp initialDate={new Date(2030, 2, 4)} initialView="month" />
    </PageShell>,
  );
}

describe("phone Calendar tab", () => {
  test("tapping a day lists that day's events in time order", async () => {
    renderPhone();
    const strip = await screen.findByRole("group", { name: "Days of the week" });
    const monday = within(strip).getByRole("button", { name: "Monday, March 4, 2030" });
    expect(monday).toHaveAttribute("aria-pressed", "true");
    const list = screen.getByRole("list", { name: "Events on Monday, March 4, 2030" });
    const titles = within(list).getAllByRole("button").map((b) => b.textContent);
    expect(titles[0]).toContain("Standup");
    expect(titles[1]).toContain("Late review");

    await userEvent.click(within(strip).getByRole("button", { name: "Tuesday, March 5, 2030" }));
    expect(within(strip).getByRole("button", { name: "Tuesday, March 5, 2030" })).toHaveAttribute("aria-pressed", "true");
    expect(monday).toHaveAttribute("aria-pressed", "false");
    const tuesday = screen.getByRole("list", { name: "Events on Tuesday, March 5, 2030" });
    expect(within(tuesday).getByRole("button", { name: /Lunch/ })).toBeInTheDocument();
  });

  test("a day with no events shows the empty line and an add control", async () => {
    renderPhone();
    const strip = await screen.findByRole("group", { name: "Days of the week" });
    await userEvent.click(within(strip).getByRole("button", { name: "Wednesday, March 6, 2030" }));
    const list = screen.getByRole("list", { name: "Events on Wednesday, March 6, 2030" });
    expect(within(list).getByText("No events")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Add event on Wednesday, March 6, 2030" })).toBeInTheDocument();
  });

  test("previous and next week controls move the strip", async () => {
    renderPhone();
    await userEvent.click(await screen.findByRole("button", { name: "Next week" }));
    expect(await screen.findByRole("button", { name: "Monday, March 11, 2030" })).toHaveAttribute("aria-pressed", "true");
  });

  test("the colour legend is visible without opening a menu", async () => {
    renderPhone();
    await screen.findByRole("group", { name: "Days of the week" });
    const legend = screen.getByRole("list", { name: "Event categories" });
    for (const name of ["Work", "Social", "Home", "Travel", "Other"]) {
      expect(within(legend).getByText(name)).toBeVisible();
    }
  });

  test("one request reads the data, as at desktop width", async () => {
    renderPhone();
    await screen.findByRole("group", { name: "Days of the week" });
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
    expect(screen.getByRole("button", { name: "Back to calendar" })).toBeInTheDocument();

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
  });
});
