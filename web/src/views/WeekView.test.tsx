import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, test, vi } from "vitest";
import { readComponentCss } from "../components/cssRules";
import { TestSession } from "../test/session";
import { mockAllDay, mockEvent, mockOccurrence } from "./fixtures";
import { WeekView } from "./WeekView";

const MARCH_4 = new Date(2030, 2, 4);

describe("WeekView", () => {
  test("lists each day as a list with its events in time order", () => {
    const events = [
      mockEvent("Late", MARCH_4, 16),
      mockEvent("Early", MARCH_4, 8),
      mockEvent("Middle", MARCH_4, 12),
      mockEvent("Other day", new Date(2030, 2, 5), 10),
    ];
    render(<WeekView events={events} date={MARCH_4} onSelectDate={vi.fn()} onSelectEvent={vi.fn()} onAddEvent={vi.fn()} />);
    expect(screen.getAllByRole("list")).toHaveLength(7);
    const monday = screen.getByRole("list", { name: "Events on Monday, March 4, 2030" });
    const items = within(monday).getAllByRole("listitem");
    expect(items.map((li) => li.textContent)).toEqual([
      expect.stringContaining("Early"),
      expect.stringContaining("Middle"),
      expect.stringContaining("Late"),
    ]);
    expect(items[0].textContent).toContain("08:00");
    const tuesday = screen.getByRole("list", { name: "Events on Tuesday, March 5, 2030" });
    expect(within(tuesday).getAllByRole("listitem")).toHaveLength(1);
    expect(within(screen.getByRole("list", { name: "Events on Sunday, March 10, 2030" })).queryByRole("listitem")).toBeNull();
    expect(screen.queryByText("Nothing planned this week.")).toBeNull();
  });

  test("shows the start and end of a timed event, and the start only when it has no end", () => {
    const events = [mockEvent("Class", MARCH_4, 15), { ...mockEvent("Market", MARCH_4, 10), end: null }];
    render(<WeekView events={events} date={MARCH_4} onSelectDate={vi.fn()} onSelectEvent={vi.fn()} onAddEvent={vi.fn()} />);
    const times = [...document.querySelectorAll(".event-chip__time")].map((time) => time.textContent);
    expect(times).toEqual(["10:00", "15:00–16:00"]);
  });

  test("repeats a multi-day title on each day in one row, joined, with the day of the run", () => {
    const events = [
      mockAllDay("Visit", MARCH_4, new Date(2030, 2, 5)),
      mockAllDay("Trip", new Date(2030, 2, 5), new Date(2030, 2, 6)),
    ];
    render(<WeekView events={events} date={MARCH_4} onSelectDate={vi.fn()} onSelectEvent={vi.fn()} onAddEvent={vi.fn()} />);

    const first = screen.getByRole("button", { name: "Visit, All day, day 1 of 2, Everyone" });
    expect(first).toHaveClass("event-button--to-next");
    expect(first).not.toHaveClass("event-button--from-previous");
    expect(first.querySelector(".event-chip__time")).toHaveTextContent("Day 1 of 2");
    expect(screen.getByRole("button", { name: "Visit, All day, day 2 of 2, Everyone" })).toHaveClass("event-button--from-previous");

    const wednesday = screen.getByRole("list", { name: "Events on Wednesday, March 6, 2030" });
    expect(wednesday.firstElementChild?.querySelector(".event-button--gap")).toHaveTextContent("Visit");
    expect(within(wednesday).getAllByRole("listitem")).toHaveLength(1);
  });

  test("selects a date and an event", async () => {
    const onSelectDate = vi.fn();
    const onSelectEvent = vi.fn();
    const event = mockEvent("Sync with alice", MARCH_4, 9);
    render(<WeekView events={[event]} date={MARCH_4} onSelectDate={onSelectDate} onSelectEvent={onSelectEvent} onAddEvent={vi.fn()} />);
    await userEvent.click(screen.getByRole("button", { name: "Wednesday, March 6, 2030" }));
    expect(onSelectDate).toHaveBeenCalledWith(new Date(2030, 2, 6));
    await userEvent.click(screen.getByRole("button", { name: /Sync with alice/ }));
    expect(onSelectEvent).toHaveBeenCalledWith(event);
  });

  test("a week without events says so once, with one add control for the selected day", async () => {
    const onAddEvent = vi.fn();
    render(<WeekView events={[]} date={MARCH_4} onSelectDate={vi.fn()} onSelectEvent={vi.fn()} onAddEvent={onAddEvent} />);
    expect(screen.getAllByText("Nothing planned this week.")).toHaveLength(1);
    await userEvent.click(screen.getByRole("button", { name: "Add event" }));
    expect(onAddEvent).toHaveBeenCalledWith(MARCH_4);
  });

  test("stacks every chip, says All day, and shows who it is for but no editor badge", () => {
    const event = { ...mockEvent("Sync", MARCH_4, 9), allDay: true, people: [2] };
    render(
      <TestSession>
        <WeekView events={[event]} date={MARCH_4} onSelectDate={vi.fn()} onSelectEvent={vi.fn()} onAddEvent={vi.fn()} />
      </TestSession>,
    );
    const button = screen.getByRole("button", { name: "Sync, All day, bob" });
    expect(button.querySelector(".event-chip--stacked .event-chip__time")).toHaveTextContent("All day");
    expect(within(button).getByRole("img")).toHaveAccessibleName("bob");
    expect(document.querySelector(".editor-badge")).toBeNull();
  });

  test("makes the copy that holds a lane open as wide as a joined chip, so both wrap alike", () => {
    const css = readComponentCss("../views/WeekView");
    expect(css).toMatch(/\.event-button--gap \{\s*flex: none;\s*width: calc\(100% \+ var\(--gap-tight\)\);/);
  });

  test("shows two occurrences of one series in a week, each with the repeat mark and repeats in its name", () => {
    const events = [mockOccurrence(9, "Choir", MARCH_4, 18), mockOccurrence(9, "Choir", new Date(2030, 2, 6), 18)];
    render(<WeekView events={events} date={MARCH_4} onSelectDate={vi.fn()} onSelectEvent={vi.fn()} onAddEvent={vi.fn()} />);
    const buttons = screen.getAllByRole("button", { name: "Choir, 18:00 to 19:00, Everyone, repeats" });
    expect(buttons).toHaveLength(2);
    for (const button of buttons) expect(button.querySelector(".event-chip__repeat")).not.toBeNull();
  });
});
