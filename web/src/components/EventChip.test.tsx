import { render, screen } from "@testing-library/react";
import { describe, expect, test } from "vitest";
import { CATEGORIES } from "./categories";
import { readComponentCss, readContrastTestSource } from "./cssRules";
import { EventChip } from "./EventChip";

describe("EventChip", () => {
  test("shows the title and the category name as text", () => {
    const { container } = render(<EventChip title="Planning" category="meeting" />);
    expect(container.textContent).toContain("Planning");
    expect(container.textContent).toContain("Meeting");
    expect(screen.getByText("Meeting")).toBeVisible();
  });

  test("shows an unknown category by its own text with the neutral style", () => {
    const { container } = render(<EventChip title="Lunch" category="work" />);
    expect(container.textContent).toContain("work");
    expect(container.querySelector(".event-chip--other")).not.toBeNull();
  });

  test("uses the token pair of its category for every category", () => {
    const css = readComponentCss("EventChip");
    for (const { id } of CATEGORIES) {
      expect(css).toContain(`background: var(--color-cat-${id}-bg)`);
      expect(css).toContain(`color: var(--color-cat-${id}-text)`);
    }
  });

  test("lists every chip token pair in the contrast test", () => {
    const contrast = readContrastTestSource();
    for (const { id } of CATEGORIES) {
      expect(contrast).toContain(`["--color-cat-${id}-text", "--color-cat-${id}-bg"]`);
    }
  });
});
