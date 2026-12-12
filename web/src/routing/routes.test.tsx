import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeAll, beforeEach, describe, expect, test, vi } from "vitest";
import { createMockServer } from "../api/mockServer";
import { CalendarApp } from "../editing/CalendarApp";

beforeAll(() => {
  HTMLDialogElement.prototype.showModal = function showModal(this: HTMLDialogElement) {
    this.setAttribute("open", "");
  };
  HTMLDialogElement.prototype.close = function close(this: HTMLDialogElement) {
    this.removeAttribute("open");
  };
});

beforeEach(() => {
  const server = createMockServer([
    { title: "Standup", category: "meeting", start: new Date(2030, 2, 4, 9).toISOString(), end: new Date(2030, 2, 4, 10).toISOString() },
  ]);
  vi.stubGlobal("fetch", server.fetch);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

const board = () => screen.queryByRole("button", { name: "Back to calendar" });

describe("routes", () => {
  test("/ shows the calendar and no board", async () => {
    window.history.replaceState(null, "", "/?date=2030-03-04&view=day");
    render(<CalendarApp />);
    expect(await screen.findByRole("button", { name: /Standup/ })).toBeInTheDocument();
    expect(board()).toBeNull();
  });

  test("/changes shows the board, and a reload of that URL shows it again with the date kept", async () => {
    window.history.replaceState(null, "", "/changes?date=2030-03-04&view=day");
    const first = render(<CalendarApp />);
    expect(board()).toBeInTheDocument();
    first.unmount();
    render(<CalendarApp />);
    expect(board()).toBeInTheDocument();
    expect(window.location.search).toBe("?date=2030-03-04&view=day");
    await userEvent.click(screen.getByRole("button", { name: "Back to calendar" }));
    expect(window.location.pathname).toBe("/");
    expect(board()).toBeNull();
    expect(await screen.findByRole("button", { name: /Standup/ })).toBeInTheDocument();
  });

  test("an unknown path falls back to / and keeps the query", async () => {
    window.history.replaceState(null, "", "/nowhere?date=2030-03-04&view=day");
    render(<CalendarApp />);
    expect(window.location.pathname).toBe("/");
    expect(window.location.search).toBe("?date=2030-03-04&view=day");
    expect(board()).toBeNull();
    expect(await screen.findByRole("button", { name: /Standup/ })).toBeInTheDocument();
  });

  test("date and view changes update the query string", async () => {
    window.history.replaceState(null, "", "/?date=2030-03-04&view=day");
    render(<CalendarApp />);
    await userEvent.click(await screen.findByRole("button", { name: "Next day" }));
    expect(window.location.search).toContain("date=2030-03-05");
    expect(window.location.search).toContain("view=day");
  });

  test("the See what changed button navigates to /changes", async () => {
    window.history.replaceState(null, "", "/");
    render(<CalendarApp />);
    await userEvent.click(await screen.findByRole("button", { name: "See what changed" }));
    expect(window.location.pathname).toBe("/changes");
  });
});
