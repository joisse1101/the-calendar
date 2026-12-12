import { render, screen, within } from "@testing-library/react";
import { describe, expect, test } from "vitest";
import { CATEGORIES } from "./categories";
import { readComponentCss } from "./cssRules";
import { PageShell } from "./PageShell";
import { setViewportWidth } from "../test/mockViewport";

describe("PageShell", () => {
  test("shows the title, the editingAs slot and the theme toggle in the header", () => {
    render(
      <PageShell title="Calendar" editingAs={<button type="button">Editing as: alice</button>}>
        content
      </PageShell>,
    );
    const header = screen.getByRole("banner");
    expect(within(header).getByRole("heading", { name: "Calendar" })).toBeTruthy();
    expect(within(header).getByRole("button", { name: /Editing as/ })).toBeTruthy();
    expect(within(header).getByRole("button", { name: "Dark theme" })).toBeTruthy();
  });

  test("renders no Editing as control when none is given", () => {
    render(<PageShell title="Calendar" />);
    expect(screen.queryByRole("button", { name: /Editing as/ })).toBeNull();
  });

  test("renders its children in the content area", () => {
    render(<PageShell title="Calendar">hello content</PageShell>);
    expect(within(screen.getByRole("main")).getByText("hello content")).toBeTruthy();
  });
});

describe("Legend", () => {
  test("lists every category name inside the shell", () => {
    render(<PageShell title="Calendar" />);
    const legend = screen.getByRole("list", { name: "Event categories" });
    for (const category of CATEGORIES) {
      expect(within(legend).getByText(category.label)).toBeTruthy();
    }
  });

  test("has no rule that hides the legend, under any media query", () => {
    const css = readComponentCss("PageShell");
    const hidingRule = /display:\s*none|visibility:\s*hidden/;
    const blocks = css.split("}").filter((block) => block.includes(".legend"));
    expect(blocks.length).toBeGreaterThan(0);
    for (const block of blocks) {
      expect(block).not.toMatch(hidingRule);
    }
  });

  test("shows a coloured dot per category from its token", () => {
    render(<PageShell title="Calendar" />);
    const legend = screen.getByRole("list", { name: "Event categories" });
    const css = readComponentCss("PageShell");
    for (const category of CATEGORIES) {
      expect(legend.querySelector(`.legend__swatch--${category.id}`)).toHaveAttribute("aria-hidden", "true");
      expect(css).toContain(`var(--event-${category.id})`);
    }
  });

  test("explains the badge ring on the calendar", () => {
    render(<PageShell title="Calendar" />);
    expect(screen.getByText("Ring on a badge: who last changed it")).toBeTruthy();
  });

  test("leaves the ring note out at phone width", () => {
    setViewportWidth(390);
    render(<PageShell title="Calendar" />);
    expect(screen.queryByText(/Ring on a badge/)).toBeNull();
  });
});
