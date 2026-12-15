import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, test, vi } from "vitest";
import { ApiError, NETWORK_FAILURE_STATUS } from "../api/errors";
import type { UseChangeLog } from "../hooks/useChangeLog";
import { RecentChanges } from "./RecentChanges";

function log(overrides: Partial<UseChangeLog>): UseChangeLog {
  return { entries: [], status: "success", error: undefined, reload: vi.fn(), ...overrides };
}

afterEach(() => {
  vi.useRealTimers();
});

describe("RecentChanges", () => {
  test("lists entries in the given order with first name, verb and title", () => {
    const entries = [
      { id: 2, eventId: 1, editor: "Bob Smith", action: "edited" as const, eventTitle: "Team lunch", at: "2030-01-02T10:00:00.000Z", scope: null, occurrenceDate: null },
      { id: 1, eventId: 1, editor: "Alice Doe", action: "added" as const, eventTitle: "Team lunch", at: "2030-01-01T10:00:00.000Z", scope: null, occurrenceDate: null },
    ];
    render(<RecentChanges log={log({ entries })} />);
    const items = within(screen.getByRole("list", { name: "Recent changes" })).getAllByRole("listitem");
    expect(items[0]).toHaveTextContent("Bob edited Team lunch");
    expect(items[1]).toHaveTextContent("Alice added Team lunch");
    expect(within(items[0]).getByRole("img", { name: "Bob Smith" })).toHaveClass("editor-badge--md");
    expect(within(items[0]).getByText("edited")).toHaveClass("change-list__verb--edited");
    expect(screen.getByText("Every change is saved under the name on the device that made it.")).toBeInTheDocument();
  });

  test("ends an entry for part of a series with its scope", () => {
    const base = { eventId: 1, editor: "alice", eventTitle: "Pottery class", at: "2030-01-02T10:00:00.000Z" };
    const entries = [
      { ...base, id: 4, action: "removed" as const, scope: "all" as const, occurrenceDate: null },
      { ...base, id: 3, action: "edited" as const, scope: "following" as const, occurrenceDate: "2030-12-12" },
      { ...base, id: 2, action: "edited" as const, scope: "one" as const, occurrenceDate: "2030-12-12" },
      { ...base, id: 1, action: "added" as const, scope: null, occurrenceDate: null },
    ];
    render(<RecentChanges log={log({ entries })} />);
    const text = screen.getAllByRole("listitem").map((item) => item.querySelector(".change-list__text")?.textContent);
    expect(text).toEqual([
      "alice removed Pottery class (all events)",
      "alice edited Pottery class (this and following, 12 Dec)",
      "alice edited Pottery class (this event, 12 Dec)",
      "alice added Pottery class",
    ]);
  });

  test("a removal a minute ago reads as a sentence with the time under it", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2030, 0, 1, 12, 1));
    const entries = [
      { id: 1, eventId: 1, editor: "Carol Doe", action: "removed" as const, eventTitle: "Old standup", at: new Date(2030, 0, 1, 12, 0).toISOString(), scope: null, occurrenceDate: null },
    ];
    render(<RecentChanges log={log({ entries })} />);
    const item = screen.getByRole("listitem");
    expect(item.querySelector(".change-list__text")).toHaveTextContent("Carol removed Old standup");
    expect(item.querySelector("time")).toHaveTextContent("1 min ago");
  });

  test("shows names and titles as text, never as markup", () => {
    const entries = [{ id: 1, eventId: 1, editor: "<img/src=x>", action: "removed" as const, eventTitle: "<b>t</b>", at: "2030-01-01T10:00:00.000Z", scope: null, occurrenceDate: null }];
    render(<RecentChanges log={log({ entries })} />);
    expect(screen.getByRole("listitem").querySelector(".change-list__text")).toHaveTextContent("<img/src=x> removed <b>t</b>");
    expect(document.querySelector("img")).toBeNull();
    expect(document.querySelector("b")).toBeNull();
  });

  test("shows loading and empty states", () => {
    const { rerender } = render(<RecentChanges log={log({ status: "loading" })} />);
    expect(screen.getByText("Loading changes…")).toBeInTheDocument();
    rerender(<RecentChanges log={log({})} />);
    expect(screen.getByText("No changes yet. Add, edit or delete an event and it shows up here.")).toBeInTheDocument();
  });

  test("shows an error with a retry that reloads", async () => {
    const reload = vi.fn();
    const error = new ApiError(500, "internal", "boom");
    render(<RecentChanges log={log({ status: "error", error, reload })} />);
    expect(screen.getByRole("alert")).toHaveTextContent("Could not load the changes.");
    await userEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(reload).toHaveBeenCalledTimes(1);
  });

  test("shows the offline message, not a load error, when the server cannot be reached", async () => {
    const reload = vi.fn();
    const error = new ApiError(NETWORK_FAILURE_STATUS, "network", "Failed to fetch");
    render(<RecentChanges log={log({ status: "error", error, reload })} />);
    expect(screen.getByRole("alert")).toHaveTextContent("Can't reach the server. What you see may be out of date.");
    expect(screen.queryByText("Could not load the changes.")).toBeNull();
    await userEvent.click(screen.getByRole("button", { name: "Retry" }));
    expect(reload).toHaveBeenCalledTimes(1);
  });
});
