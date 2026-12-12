import { render, screen, within } from "@testing-library/react";
import { describe, expect, test } from "vitest";
import { CATEGORIES } from "./categories";
import { readComponentCss } from "./cssRules";
import { PageShell } from "./PageShell";

describe("PageShell", () => {
  test("shows the title, the Editing as placeholder and the theme toggle in the header", () => {
    render(<PageShell title="Calendar">content</PageShell>);
    const header = screen.getByRole("banner");
    expect(within(header).getByRole("heading", { name: "Calendar" })).toBeTruthy();
    expect(within(header).getByRole("button", { name: /Editing as/ })).toBeTruthy();
    expect(within(header).getByRole("button", { name: "Dark theme" })).toBeTruthy();
  });

  test("renders the Editing as placeholder focusable and marked not functional", () => {
    render(<PageShell title="Calendar" />);
    const placeholder = screen.getByRole("button", { name: /Editing as/ });
    expect(placeholder.getAttribute("aria-disabled")).toBe("true");
    expect(placeholder.hasAttribute("disabled")).toBe(false);
    expect(placeholder.textContent).toContain("not available yet");
    placeholder.focus();
    expect(document.activeElement).toBe(placeholder);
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

  test("colours each swatch from its category token", () => {
    const css = readComponentCss("PageShell");
    for (const category of CATEGORIES) {
      expect(css).toContain(`.legend__swatch--${category.id}`);
      expect(css).toContain(`var(--color-cat-${category.id}-bg)`);
    }
  });
});
