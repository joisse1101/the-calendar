import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, test, vi } from "vitest";
import { DayView } from "./DayView";
import { mockEvent } from "./fixtures";

const MARCH_4 = new Date(2030, 2, 4);

describe("DayView", () => {
  test("lists every event of the day once, in time order", () => {
    const events = [mockEvent("Second", MARCH_4, 15), mockEvent("First", MARCH_4, 9), mockEvent("Elsewhere", new Date(2030, 2, 5), 9)];
    render(<DayView events={events} date={MARCH_4} onSelectEvent={vi.fn()} onAddEvent={vi.fn()} />);
    const items = screen.getAllByRole("listitem");
    expect(items.map((li) => li.textContent)).toEqual([expect.stringContaining("First"), expect.stringContaining("Second")]);
    expect(screen.queryByText("Nothing planned for this day.")).toBeNull();
  });

  test("a row shows the time, title, category name and who last changed it", () => {
    const event = mockEvent("Market day", MARCH_4, 10, "home");
    render(
      <DayView
        events={[event]}
        date={MARCH_4}
        onSelectEvent={vi.fn()}
        onAddEvent={vi.fn()}
        lastEditors={new Map([[event.id, "Bob Smith"]])}
      />,
    );
    const row = screen.getByRole("listitem");
    for (const text of ["10:00", "Market day", "Home", "Last changed by Bob"]) expect(row).toHaveTextContent(text);
    expect(screen.queryByRole("button", { name: "Add event" })).toBeNull();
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
