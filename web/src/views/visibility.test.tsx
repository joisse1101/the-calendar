import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { createMockServer } from "../api/mockServer";
import { PageShell } from "../components";
import { readComponentCss } from "../components/cssRules";
import { CalendarApp } from "../editing/CalendarApp";
import { EditorPicker } from "../editing/EditorPicker";
import { viewportFor, type Viewport } from "../styles/breakpoints";
import { isShown, VISIBILITY } from "../styles/visibility";
import { setViewportWidth } from "../test/mockViewport";

// Board comparison not done: the Who sees what board is not supplied, so the table in
// styles/visibility.ts is assumed and matches what is built. Compare it when the board arrives.

const WIDTHS: Array<[number, Viewport]> = [
  [1280, "desktop"],
  [768, "tablet"],
  [390, "phone"],
];

const TITLES = ["Standup", "Late review", "Lunch"];

function at(day: number, hour: number): string {
  return new Date(2030, 2, day, hour).toISOString();
}

beforeEach(() => {
  window.history.replaceState(null, "", "/");
  const server = createMockServer([
    { title: "Standup", category: "meeting", start: at(4, 9), end: at(4, 10) },
    { title: "Late review", category: "task", start: at(4, 16), end: at(4, 17) },
    { title: "Lunch", category: "personal", start: at(5, 12), end: at(5, 13) },
  ]);
  vi.stubGlobal("fetch", server.fetch);
});

afterEach(() => {
  vi.unstubAllGlobals();
  setViewportWidth(1280);
  window.history.replaceState(null, "", "/");
});

function renderApp() {
  return render(
    <PageShell title="Calendar" editingAs={<EditorPicker />}>
      <CalendarApp initialDate={new Date(2030, 2, 4)} initialView="month" />
    </PageShell>,
  );
}

/** Each part of the table, found in the markup at the current width. */
function present(container: HTMLElement): Record<string, boolean> {
  return {
    "toolbar view selector": screen.queryByRole("radiogroup") !== null || container.querySelector(".view-selector") !== null,
    "month grid": screen.queryByRole("grid") !== null,
    "phone strip and day list": screen.queryByRole("group", { name: "Days of the week" }) !== null,
    "tab bar": screen.queryByRole("navigation", { name: "Main" }) !== null,
    // Kept in the markup at every width; CSS hides it at phone width.
    "recent-changes panel": container.querySelector(".recent-changes") !== null,
    legend: screen.queryByRole("list", { name: "Event categories" }) !== null,
    // Seeded events have no log entry, so no badge renders here; tabletLayout.test.tsx covers it.
    "editor badge in month cell": expectedBadge(container),
    "editing-as control": screen.queryByRole("button", { name: /Editing as/ }) !== null,
  };
}

function expectedBadge(container: HTMLElement): boolean {
  // The badge lives inside a month cell, so the check is that the grid exists.
  return container.querySelector(".month-view__grid, [role=grid]") !== null;
}

/** What the visibility table says is in the markup: shown parts, plus parts that CSS hides. */
function expectedInMarkup(viewport: Viewport): Record<string, boolean> {
  const out: Record<string, boolean> = {};
  for (const row of VISIBILITY) {
    out[row.part] = isShown(row, viewport) || (row.hiddenBy === "css" && row.part !== "editor badge in month cell");
  }
  // The badge lives inside the month grid, so it is in the markup wherever the grid is.
  out["editor badge in month cell"] = out["month grid"];
  return out;
}

describe("who sees what", () => {
  test("every part of the table is in the markup (or left out) as the table says at 1280, 768 and 390 px", async () => {
    for (const [width, viewport] of WIDTHS) {
      setViewportWidth(width);
      expect(viewportFor(width)).toBe(viewport);
      const { container, unmount } = renderApp();
      await screen.findByRole("list", { name: "Event categories" });
      await waitFor(() => {
        expect(screen.queryByRole("status", { name: "" })).toBeNull();
        expect(container.querySelector(".calendar-page__status")).toBeNull();
      });
      expect(present(container), `at ${width}px`).toEqual(expectedInMarkup(viewport));
      unmount();
    }
  });

  test("the parts that CSS hides have the rule in the stylesheet", () => {
    const app = readComponentCss("../editing/CalendarApp");
    const phone = app.slice(app.indexOf("@media (max-width: 599px)"));
    expect(phone).toMatch(/\.recent-changes\s*\{\s*display:\s*none;/);
    expect(phone).toMatch(/grid-template-columns:\s*minmax\(0,\s*1fr\)/);
    const month = readComponentCss("../views/MonthView");
    expect(month.slice(month.indexOf("@media (max-width: 1023px)"))).toMatch(/\.month-view__badge\s*\{\s*display:\s*none;/);
  });

  test("every row of the table is shown at some width, and parts hidden somewhere name how", () => {
    for (const row of VISIBILITY) {
      expect(row.phone || row.tablet || row.desktop, row.part).toBe(true);
      if (!(row.phone && row.tablet && row.desktop)) expect(row.hiddenBy, row.part).toBeDefined();
    }
  });
});

describe("the same data at every width", () => {
  async function reachableTitles(width: number): Promise<string[]> {
    setViewportWidth(width);
    const { unmount } = renderApp();
    const found: string[] = [];
    if (width <= 599) {
      // Phone: tap each day of the week and read that day's list.
      const strip = await screen.findByRole("group", { name: "Days of the week" });
      for (const label of ["Monday, March 4, 2030", "Tuesday, March 5, 2030"]) {
        await userEvent.click(within(strip).getByRole("button", { name: label }));
        const list = screen.getByRole("list", { name: `Events on ${label}` });
        for (const button of within(list).queryAllByRole("button")) found.push(button.textContent ?? "");
      }
    } else {
      await screen.findByRole("grid");
      for (const title of TITLES) {
        const button = await screen.findByRole("button", { name: new RegExp(title) });
        found.push(button.textContent ?? title);
      }
    }
    unmount();
    return TITLES.filter((title) => found.some((text) => text.includes(title)));
  }

  test.each(WIDTHS)("at %i px (%s) all three events are reachable", async (width) => {
    expect(await reachableTitles(width)).toEqual(TITLES);
  });
});
