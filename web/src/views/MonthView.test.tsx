import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, test, vi } from "vitest";
import { mockEvent } from "./fixtures";
import { MonthView } from "./MonthView";

const MARCH_4 = new Date(2030, 2, 4);

function setup() {
  const onSelectDate = vi.fn();
  const onSelectEvent = vi.fn();
  const events = [mockEvent("Standup with alice", MARCH_4, 9), mockEvent("Review with bob", new Date(2030, 2, 6), 14)];
  render(
    <MonthView events={events} date={MARCH_4} onSelectDate={onSelectDate} onSelectEvent={onSelectEvent} onOpenDay={vi.fn()} />,
  );
  return { onSelectDate, onSelectEvent, events };
}

describe("MonthView", () => {
  test("is a grid with rows, column headers and one gridcell per day including leading and trailing days", () => {
    setup();
    expect(screen.getByRole("grid", { name: "March 2030" })).toBeInTheDocument();
    expect(screen.getAllByRole("columnheader")).toHaveLength(7);
    // March 2030 starts on a Friday and ends on a Sunday: Mon 25 Feb to Sun 31 Mar = 5 weeks.
    expect(screen.getAllByRole("gridcell")).toHaveLength(35);
    expect(screen.getAllByRole("row")).toHaveLength(6);
    expect(screen.getByRole("gridcell", { name: "Monday, February 25, 2030" })).toBeInTheDocument();
  });

  test("shows each event as a chip in the cell of its day", () => {
    setup();
    const cell = screen.getByRole("gridcell", { name: "Monday, March 4, 2030" });
    expect(within(cell).getByText("Standup with alice")).toBeInTheDocument();
    expect(within(cell).getByRole("button", { name: "Standup with alice, 09:00, Everyone" })).toBeInTheDocument();
    const other = screen.getByRole("gridcell", { name: "Wednesday, March 6, 2030" });
    expect(within(other).getByText("Review with bob")).toBeInTheDocument();
    expect(within(other).getByRole("button", { name: "Review with bob, 14:00, Everyone" })).toBeInTheDocument();
    expect(within(cell).queryByText("Review with bob")).toBeNull();
  });

  test("stacks a timed event's chip and keeps an all-day one on one line without a time", () => {
    const events = [mockEvent("Timed", MARCH_4, 9), { ...mockEvent("Whole day", MARCH_4, 10), allDay: true }];
    render(<MonthView events={events} date={MARCH_4} onSelectDate={vi.fn()} onSelectEvent={vi.fn()} onOpenDay={vi.fn()} />);
    const timed = screen.getByRole("button", { name: "Timed, 09:00, Everyone" });
    expect(timed.querySelector(".event-chip--stacked .event-chip__time")).toHaveTextContent("09:00");
    const allDay = screen.getByRole("button", { name: "Whole day, All day, Everyone" });
    expect(allDay.querySelector(".event-chip--stacked")).toBeNull();
    expect(allDay.querySelector(".event-chip__time")).toBeNull();
  });

  test("only the selected day is in the tab order", () => {
    setup();
    const cells = screen.getAllByRole("gridcell");
    expect(cells.filter((c) => c.tabIndex === 0)).toEqual([screen.getByRole("gridcell", { name: "Monday, March 4, 2030" })]);
  });

  test("arrow keys, Home and End move focus between day cells", async () => {
    setup();
    await userEvent.tab();
    expect(screen.getByRole("gridcell", { name: "Monday, March 4, 2030" })).toHaveFocus();
    await userEvent.keyboard("{ArrowRight}");
    expect(screen.getByRole("gridcell", { name: "Tuesday, March 5, 2030" })).toHaveFocus();
    await userEvent.keyboard("{ArrowDown}");
    expect(screen.getByRole("gridcell", { name: "Tuesday, March 12, 2030" })).toHaveFocus();
    await userEvent.keyboard("{ArrowLeft}{ArrowUp}");
    expect(screen.getByRole("gridcell", { name: "Monday, March 4, 2030" })).toHaveFocus();
    await userEvent.keyboard("{End}");
    expect(screen.getByRole("gridcell", { name: "Sunday, March 10, 2030" })).toHaveFocus();
    await userEvent.keyboard("{Home}");
    expect(screen.getByRole("gridcell", { name: "Monday, March 4, 2030" })).toHaveFocus();
    expect(screen.getByRole("gridcell", { name: "Monday, March 4, 2030" })).toHaveAttribute("tabindex", "0");
    expect(screen.getByRole("gridcell", { name: "Tuesday, March 5, 2030" })).toHaveAttribute("tabindex", "-1");
  });

  test("Enter and click select a day", async () => {
    const { onSelectDate } = setup();
    await userEvent.tab();
    await userEvent.keyboard("{ArrowRight}{Enter}");
    expect(onSelectDate).toHaveBeenLastCalledWith(new Date(2030, 2, 5));
    await userEvent.click(screen.getByRole("gridcell", { name: "Friday, March 8, 2030" }));
    expect(onSelectDate).toHaveBeenLastCalledWith(new Date(2030, 2, 8));
  });

  test("a busy day lists three events and a +N more button that opens the day", async () => {
    const events = [9, 10, 11, 12, 13].map((hour) => mockEvent(`Event ${hour}`, MARCH_4, hour));
    const onSelectDate = vi.fn();
    const onOpenDay = vi.fn();
    render(
      <MonthView events={events} date={MARCH_4} onSelectDate={onSelectDate} onSelectEvent={vi.fn()} onOpenDay={onOpenDay} />,
    );
    const cell = screen.getByRole("gridcell", { name: "Monday, March 4, 2030" });
    expect(within(cell).getAllByRole("listitem")).toHaveLength(3);
    await userEvent.click(within(cell).getByRole("button", { name: "+2 more" }));
    expect(onOpenDay).toHaveBeenCalledWith(MARCH_4);
    expect(onSelectDate).not.toHaveBeenCalled();
  });

  test("selecting a chip reports the event and not the day", async () => {
    const { onSelectDate, onSelectEvent, events } = setup();
    await userEvent.click(screen.getByRole("button", { name: /Standup with alice/ }));
    expect(onSelectEvent).toHaveBeenCalledWith(events[0]);
    expect(onSelectDate).not.toHaveBeenCalled();
  });
});
