import { render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { createEvent } from "../api/client";
import { createMockServer } from "../api/mockServer";
import { readComponentCss } from "../components/cssRules";
import { CalendarApp } from "../editing/CalendarApp";
import { setViewportWidth } from "../test/mockViewport";
import { TestSession } from "../test/session";

function at(day: number, hour: number): string {
  return new Date(2030, 2, day, hour).toISOString();
}

beforeEach(async () => {
  window.history.replaceState(null, "", "/");
  const server = createMockServer([]);
  vi.stubGlobal("fetch", server.fetch);
  // A write puts the event in the change log, which is where its last editor comes from.
  await createEvent({ title: "Standup", category: "meeting", start: at(4, 9), end: at(4, 10), allDay: false });
});

afterEach(() => {
  vi.unstubAllGlobals();
  setViewportWidth(1280);
});

async function badgeCount(width: number): Promise<number> {
  setViewportWidth(width);
  const { container, unmount } = render(<CalendarApp initialDate={new Date(2030, 2, 4)} initialView="month" />, { wrapper: TestSession });
  await screen.findByRole("button", { name: /Standup/ });
  await waitFor(() => expect(container.querySelectorAll(".month-view__badge").length).toBeGreaterThan(0));
  const count = container.querySelectorAll(".month-view__badge").length;
  unmount();
  return count;
}

describe("tablet month cells", () => {
  test("the badge element is in the markup at 1280 and at 768 (CSS decides what shows)", async () => {
    expect(await badgeCount(1280)).toBe(1);
    expect(await badgeCount(768)).toBe(1);
  });

  test.each([1280, 768])("at %i px a month cell event shows its time and title", async (width) => {
    setViewportWidth(width);
    render(<CalendarApp initialDate={new Date(2030, 2, 4)} initialView="month" />, { wrapper: TestSession });
    const event = await screen.findByRole("button", { name: /Standup/ });
    expect(event).toHaveTextContent(/9.*Standup/);
  });

  test("the stylesheet hides the badge in the media block that ends at the tablet edge", () => {
    const css = readComponentCss("../views/MonthView");
    const block = css.slice(css.indexOf("@media (max-width: 1023px)"));
    expect(block).toContain(".month-view__badge");
    expect(block).toMatch(/\.month-view__badge\s*\{\s*display:\s*none;/);
    // Outside that block (desktop) nothing hides the badge.
    expect(css.slice(0, css.indexOf("@media (max-width: 1023px)"))).not.toContain("month-view__badge");
  });
});
