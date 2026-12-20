import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeAll, beforeEach, describe, expect, test, vi } from "vitest";
import { createMockServer } from "../api/mockServer";
import { CalendarApp } from "../editing/CalendarApp";
import { setViewportWidth } from "../test/mockViewport";
import { TestSession } from "../test/session";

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
    { title: "Standup", start: new Date(2030, 2, 4, 9).toISOString(), end: new Date(2030, 2, 4, 10).toISOString() },
  ]);
  vi.stubGlobal("fetch", server.fetch);
});

afterEach(() => {
  vi.unstubAllGlobals();
  setViewportWidth(1280);
});

const changesHeading = () => screen.queryByRole("heading", { level: 1, name: "Recent changes" });
const panel = () => screen.queryByRole("complementary", { name: "Recent changes" });

describe("routes", () => {
  test("/ shows the calendar with the panel", async () => {
    window.history.replaceState(null, "", "/?date=2030-03-04&view=day");
    render(<CalendarApp />, { wrapper: TestSession });
    expect(await screen.findByRole("button", { name: /Standup/ })).toBeInTheDocument();
    expect(panel()).toBeInTheDocument();
    expect(changesHeading()).toBeNull();
  });

  test.each([1440, 768])("at %i px /changes shows the calendar with the Recent changes panel", async (width) => {
    setViewportWidth(width);
    window.history.replaceState(null, "", "/changes?date=2030-03-04&view=day");
    render(<CalendarApp />, { wrapper: TestSession });
    expect(await screen.findByRole("button", { name: /Standup/ })).toBeInTheDocument();
    expect(panel()).toBeInTheDocument();
    expect(changesHeading()).toBeNull();
    expect(window.location.pathname).toBe("/changes");
  });

  test("on a phone, a reload of /changes shows the Changes tab again with the date kept", async () => {
    setViewportWidth(390);
    window.history.replaceState(null, "", "/changes?date=2030-03-04&view=day");
    const first = render(<CalendarApp />, { wrapper: TestSession });
    expect(changesHeading()).toBeInTheDocument();
    first.unmount();
    render(<CalendarApp />, { wrapper: TestSession });
    expect(changesHeading()).toBeInTheDocument();
    expect(window.location.search).toBe("?date=2030-03-04&view=day");
    expect(screen.queryByRole("button", { name: "Previous" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Today" })).toBeNull();
    expect(screen.getByText("Every change is saved under the name on the device that made it.", { selector: ".changes-tab p" })).toBeInTheDocument();

    await userEvent.click(screen.getByRole("link", { name: "Calendar" }));
    expect(window.location.pathname).toBe("/");
    expect(changesHeading()).toBeNull();
    expect(await screen.findByRole("button", { name: /Standup/ })).toBeInTheDocument();
  });

  test.each([
    ["/", false],
    ["/changes", false],
    ["/settings", true],
    ["/admin", false],
  ])("on a phone, %s has the Dark mode switch: %s", async (path, hasSwitch) => {
    setViewportWidth(390);
    window.history.replaceState(null, "", path);
    render(<CalendarApp />, { wrapper: TestSession });
    await screen.findByRole("heading", { level: 1 });
    expect(screen.queryByRole("switch", { name: "Dark mode" }) !== null).toBe(hasSwitch);
    expect(screen.queryByRole("switch", { name: "Dark" })).toBeNull();
  });

  test("an unknown path falls back to / and keeps the query", async () => {
    window.history.replaceState(null, "", "/nowhere?date=2030-03-04&view=day");
    render(<CalendarApp />, { wrapper: TestSession });
    expect(window.location.pathname).toBe("/");
    expect(window.location.search).toBe("?date=2030-03-04&view=day");
    expect(changesHeading()).toBeNull();
    expect(await screen.findByRole("button", { name: /Standup/ })).toBeInTheDocument();
  });

  test("date and view changes update the query string", async () => {
    window.history.replaceState(null, "", "/?date=2030-03-04&view=day");
    render(<CalendarApp />, { wrapper: TestSession });
    await userEvent.click(await screen.findByRole("button", { name: "Next" }));
    expect(window.location.search).toContain("date=2030-03-05");
    expect(window.location.search).toContain("view=day");
  });
});
