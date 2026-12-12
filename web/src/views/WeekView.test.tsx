import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, test, vi } from "vitest";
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
    expect(within(screen.getByRole("list", { name: "Events on Sunday, March 10, 2030" })).getByText("No events")).toBeInTheDocument();
  });

  test("selects a date, an event and the add action for a day", async () => {
    const onSelectDate = vi.fn();
    const onSelectEvent = vi.fn();
    const onAddEvent = vi.fn();
    const event = mockEvent("Sync with alice", MARCH_4, 9);
    render(<WeekView events={[event]} date={MARCH_4} onSelectDate={onSelectDate} onSelectEvent={onSelectEvent} onAddEvent={onAddEvent} />);
    await userEvent.click(screen.getByRole("button", { name: "Wednesday, March 6, 2030" }));
    expect(onSelectDate).toHaveBeenCalledWith(new Date(2030, 2, 6));
    await userEvent.click(screen.getByRole("button", { name: /Sync with alice/ }));
    expect(onSelectEvent).toHaveBeenCalledWith(event);
    await userEvent.click(screen.getByRole("button", { name: "Add event on Friday, March 8, 2030" }));
    expect(onAddEvent).toHaveBeenCalledWith(new Date(2030, 2, 8));
  });
});
