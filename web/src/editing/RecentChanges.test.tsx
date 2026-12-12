import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, test, vi } from "vitest";
import { ApiError } from "../api/errors";
import type { UseChangeLog } from "../hooks/useChangeLog";
import { RecentChanges } from "./RecentChanges";

function log(overrides: Partial<UseChangeLog>): UseChangeLog {
  return { entries: [], status: "success", error: undefined, reload: vi.fn(), ...overrides };
}

describe("RecentChanges", () => {
  test("lists entries as list items in the given order with the wording", () => {
    const entries = [
      { id: 2, eventId: 1, editor: "bob", action: "edited" as const, eventTitle: "Team lunch", at: "2030-01-02T10:00:00.000Z" },
      { id: 1, eventId: 1, editor: "alice", action: "added" as const, eventTitle: "Team lunch", at: "2030-01-01T10:00:00.000Z" },
    ];
    render(<RecentChanges log={log({ entries })} onOpenBoard={vi.fn()} />);
    const items = within(screen.getByRole("list", { name: "Recent changes" })).getAllByRole("listitem");
    expect(items[0]).toHaveTextContent("bob edited Team lunch");
    expect(items[1]).toHaveTextContent("alice added Team lunch");
  });

  test("shows names as text, never as markup", () => {
    const entries = [{ id: 1, eventId: 1, editor: "<img src=x>", action: "removed" as const, eventTitle: "<b>t</b>", at: "2030-01-01T10:00:00.000Z" }];
    render(<RecentChanges log={log({ entries })} onOpenBoard={vi.fn()} />);
    expect(screen.getByText("<img src=x> removed <b>t</b>")).toBeInTheDocument();
    expect(document.querySelector("img")).toBeNull();
  });

  test("shows loading and empty states", () => {
    const { rerender } = render(<RecentChanges log={log({ status: "loading" })} onOpenBoard={vi.fn()} />);
    expect(screen.getByText("Loading changes…")).toBeInTheDocument();
    rerender(<RecentChanges log={log({})} onOpenBoard={vi.fn()} />);
    expect(screen.getByText("No changes yet.")).toBeInTheDocument();
  });

  test("shows an error with a retry that reloads", async () => {
    const reload = vi.fn();
    const error = new ApiError(500, "internal", "boom");
    render(<RecentChanges log={log({ status: "error", error, reload })} onOpenBoard={vi.fn()} />);
    expect(screen.getByRole("alert")).toHaveTextContent("Could not load the changes.");
    await userEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(reload).toHaveBeenCalledTimes(1);
  });

  test("See what changed opens the board", async () => {
    const onOpenBoard = vi.fn();
    render(<RecentChanges log={log({})} onOpenBoard={onOpenBoard} />);
    await userEvent.click(screen.getByRole("button", { name: "See what changed" }));
    expect(onOpenBoard).toHaveBeenCalledTimes(1);
  });
});
