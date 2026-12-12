import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { createMockServer, type MockServer } from "../api/mockServer";
import { CalendarPage } from "./CalendarPage";

function at(month: number, day: number, hour: number): string {
  return new Date(2030, month - 1, day, hour).toISOString();
}

let server: MockServer;

beforeEach(() => {
  server = createMockServer([
    { title: "Standup with alice", category: "meeting", start: at(3, 4, 9), end: at(3, 4, 10) },
    { title: "Review with bob", category: "task", start: at(3, 6, 14), end: at(3, 6, 15) },
    { title: "April fair", category: "holiday", start: at(4, 2, 9), end: at(4, 2, 10) },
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
      server.seed({ title: `Extra ${hour}`, category: "work", start: at(3, 4, hour), end: at(3, 4, hour + 1) });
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
