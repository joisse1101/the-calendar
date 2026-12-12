import { render, screen, within } from "@testing-library/react";
import { describe, expect, test } from "vitest";
import { CATEGORIES } from "./categories";
import { readComponentCss } from "./cssRules";
import { PageShell } from "./PageShell";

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
  /** The design event colour each of the current category ids borrows. */
  const COLOURS = { meeting: "work", task: "home", holiday: "travel", personal: "social" } as const;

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

  test("colours each swatch from its category token", () => {
    const css = readComponentCss("PageShell");
    for (const category of CATEGORIES) {
      expect(css).toContain(`.legend__swatch--${category.id}`);
      expect(css).toContain(`var(--event-${COLOURS[category.id]})`);
    }
  });
});
