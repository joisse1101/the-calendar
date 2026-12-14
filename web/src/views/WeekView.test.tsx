import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, test, vi } from "vitest";
import { TestSession } from "../test/session";
import { mockEvent } from "./fixtures";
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
});
