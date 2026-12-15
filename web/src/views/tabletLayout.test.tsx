import { render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { createEvent } from "../api/client";
import { createMockServer } from "../api/mockServer";
import { readComponentCss } from "../components/cssRules";
import { CalendarApp } from "../editing/CalendarApp";
import { readTokens } from "../styles/tokens-parse";
import { setViewportWidth } from "../test/mockViewport";
import { TestSession } from "../test/session";
import { TEST_TIME_ZONE } from "../test/timeZone";

function at(day: number, hour: number): string {
  return new Date(2030, 2, day, hour).toISOString();
}

beforeEach(async () => {
  window.history.replaceState(null, "", "/");
  const server = createMockServer([]);
  vi.stubGlobal("fetch", server.fetch);
  // A write puts the event in the change log, which is where its last editor comes from.
  await createEvent({ title: "Standup", start: at(4, 9), end: at(4, 10), allDay: false, timeZone: TEST_TIME_ZONE, people: [], repeat: null });
});

afterEach(() => {
  vi.unstubAllGlobals();
  setViewportWidth(1280);
});

describe("tablet month cells", () => {
  test.each([1280, 768])("at %i px a month cell event shows its time, title and people, and no editor badge", async (width) => {
    setViewportWidth(width);
    render(<CalendarApp initialDate={new Date(2030, 2, 4)} initialView="month" />, { wrapper: TestSession });
    const event = await screen.findByRole("button", { name: "Standup, 09:00 to 10:00, Everyone" });
    expect(event).toHaveTextContent(/09:00.*Standup/);
    expect(within(event).getByRole("img", { name: "Everyone" })).toBeInTheDocument();
    // The change panel has loaded its badge, so the log that would feed a cell badge is in.
    await within(screen.getByRole("complementary")).findByRole("img", { name: "alice" });
    expect(screen.getByRole("grid").querySelector(".editor-badge")).toBeNull();
  });

  test("at 768 px the Showing picker is above the selected day", async () => {
    setViewportWidth(768);
    render(<CalendarApp initialDate={new Date(2030, 2, 4)} initialView="month" />, { wrapper: TestSession });
    const picker = screen.getByRole("group", { name: "Showing" });
    const heading = await screen.findByRole("heading", { level: 2, name: "Monday 4 March" });
    expect(picker.compareDocumentPosition(heading) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  test("at 768 px the day view's Last changed by goes to a second line, as the design draws it", () => {
    // jsdom has no layout, so the row's flex bases are added up from the tokens.
    const tokens = readTokens().light;
    const px = (name: string) => parseFloat(tokens[name]) * (tokens[name].endsWith("rem") ? 16 : 1);
    const bases = ["--day-time-width", "--day-chip-basis", "--day-who-width", "--day-editor-basis"];
    const row = bases.reduce((sum, name) => sum + px(name), 3 * px("--space-4"));
    const pageGutter = 0.03 * 768; // the 3vw of --page-gutter-x
    const dayBoxBorder = 2;
    const available = 768 - 2 * pageGutter - 2 * px("--panel-pad") - dayBoxBorder;
    expect(tokens["--day-chip-basis"]).toBe("14rem");
    expect(row).toBeGreaterThan(available);
    // Without the editor the other three still share one line.
    expect(row - px("--day-editor-basis") - px("--space-4")).toBeLessThanOrEqual(available);
  });

  test("the stylesheet packs the marks closer in the media block that ends at the tablet edge", () => {
    const css = readComponentCss("../views/MonthView");
    const block = css.slice(css.indexOf("@media (max-width: 1023px)"));
    expect(block).toContain(".month-view__event .pmarks .pmark + .pmark");
  });
});
