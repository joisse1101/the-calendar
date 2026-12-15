import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, test, vi } from "vitest";
import { TestSession } from "../test/session";
import { DayView } from "./DayView";
import { mockAllDay, mockEvent } from "./fixtures";

const MARCH_4 = new Date(2030, 2, 4);

describe("DayView", () => {
  test("lists every event of the day once, in time order", () => {
    const events = [mockEvent("Second", MARCH_4, 15), mockEvent("First", MARCH_4, 9), mockEvent("Elsewhere", new Date(2030, 2, 5), 9)];
    render(<DayView events={events} date={MARCH_4} onSelectEvent={vi.fn()} onAddEvent={vi.fn()} />);
    const items = screen.getAllByRole("listitem");
    expect(items.map((li) => li.textContent)).toEqual([expect.stringContaining("First"), expect.stringContaining("Second")]);
    expect(screen.queryByText("Nothing planned for this day.")).toBeNull();
  });

  test("a row shows the time, title and who last changed it", () => {
    const event = { ...mockEvent("Market day", MARCH_4, 10), updatedBy: 2 };
    render(
      <TestSession>
        <DayView events={[event]} date={MARCH_4} onSelectEvent={vi.fn()} onAddEvent={vi.fn()} />
      </TestSession>,
    );
    const row = screen.getByRole("listitem");
    for (const text of ["10:00", "Market day", "Everyone", "Last changed by bob"]) expect(row).toHaveTextContent(text);
    expect(screen.queryByRole("button", { name: "Add event" })).toBeNull();
  });

  test("names who each event is for in a column of its own, with a one-line chip without the time", () => {
    const events = [mockEvent("Market day", MARCH_4, 10), { ...mockEvent("Pottery", MARCH_4, 15), people: [1, 2] }];
    render(
      <TestSession>
        <DayView events={events} date={MARCH_4} onSelectEvent={vi.fn()} onAddEvent={vi.fn()} />
      </TestSession>,
    );
    const [market, pottery] = screen.getAllByRole("listitem");
    expect(market.querySelector(".day-view__who")).toHaveTextContent("Everyone");
    expect(pottery.querySelector(".day-view__who")).toHaveTextContent("alice, bob");
    const button = within(pottery).getByRole("button", { name: "Pottery, 15:00 to 16:00, alice, bob" });
    expect(button.querySelector(".event-chip--stacked")).toBeNull();
    expect(button.querySelector(".event-chip__time")).toBeNull();
  });

  test("says day n of m for a multi-day event and lists it first", () => {
    const trip = mockAllDay("Lisbon trip", new Date(2030, 2, 3), new Date(2030, 2, 5));
    render(<DayView events={[mockEvent("Market day", MARCH_4, 10), trip]} date={MARCH_4} onSelectEvent={vi.fn()} onAddEvent={vi.fn()} />);
    const [first, second] = screen.getAllByRole("listitem");
    expect(first.querySelector(".day-view__time")).toHaveTextContent("All day, day 2 of 3");
    expect(within(first).getByRole("button")).toHaveAccessibleName("Lisbon trip, All day, day 2 of 3, Everyone");
    expect(second.querySelector(".day-view__time")).toHaveTextContent("10:00 to 11:00");
  });

  test("shows nothing about the editor when updatedBy is null or not a known name", () => {
    const events = [mockEvent("Market day", MARCH_4, 10), { ...mockEvent("Pottery", MARCH_4, 12), updatedBy: 99 }];
    render(
      <TestSession>
        <DayView events={events} date={MARCH_4} onSelectEvent={vi.fn()} onAddEvent={vi.fn()} />
      </TestSession>,
    );
    expect(screen.queryByText(/Last changed by/)).toBeNull();
  });

  test("an occurrence of a series has the repeat mark, says repeats and gives the rule in words", () => {
    const march9 = new Date(2030, 2, 9);
    const choir = {
      ...mockEvent("Choir", march9, 10),
      repeat: { freq: "week" as const, every: 1, days: [5], monthBy: "date" as const, ends: "count" as const, count: 6 },
      occurrenceDate: "2030-03-09",
    };
    render(<DayView events={[choir]} date={march9} onSelectEvent={vi.fn()} onAddEvent={vi.fn()} />);
    const row = screen.getByRole("listitem");
    expect(within(row).getByRole("button")).toHaveAccessibleName("Choir, 10:00 to 11:00, Everyone, repeats");
    expect(row.querySelector(".event-chip__repeat")).not.toBeNull();
    expect(row.querySelector(".day-view__repeat")).toHaveTextContent("Every week on Sat, 6 times");
  });

  test("a one-off has no repeat mark or rule line", () => {
    render(<DayView events={[mockEvent("Market day", MARCH_4, 10)]} date={MARCH_4} onSelectEvent={vi.fn()} onAddEvent={vi.fn()} />);
    expect(document.querySelector(".event-chip__repeat")).toBeNull();
    expect(document.querySelector(".day-view__repeat")).toBeNull();
  });

  test("selects an event", async () => {
    const event = mockEvent("Call bob", MARCH_4, 9);
    const onSelectEvent = vi.fn();
    render(<DayView events={[event]} date={MARCH_4} onSelectEvent={onSelectEvent} onAddEvent={vi.fn()} />);
    await userEvent.click(screen.getByRole("button", { name: /Call bob/ }));
    expect(onSelectEvent).toHaveBeenCalledWith(event);
  });

  test("a day without events shows the empty message and an add-event action", async () => {
    const onAddEvent = vi.fn();
    render(<DayView events={[mockEvent("Elsewhere", new Date(2030, 2, 5), 9)]} date={MARCH_4} onSelectEvent={vi.fn()} onAddEvent={onAddEvent} />);
    expect(screen.getByText("Nothing planned for this day.")).toBeInTheDocument();
    expect(screen.queryByRole("list")).toBeNull();
    await userEvent.click(screen.getByRole("button", { name: "Add event" }));
    expect(onAddEvent).toHaveBeenCalledWith(MARCH_4);
  });
});
