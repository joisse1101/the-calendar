import { render, screen } from "@testing-library/react";
import { describe, expect, test } from "vitest";
import { CATEGORIES } from "./categories";
import { readComponentCss, readContrastTestSource } from "./cssRules";
import { EventChip } from "./EventChip";

/** The design tint each of the current category ids borrows. */
const TINTS = { meeting: "work", task: "home", holiday: "travel", personal: "social" } as const;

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

  test("uses the event tint of its category for every category, with the main text colour", () => {
    const css = readComponentCss("EventChip");
    for (const { id } of CATEGORIES) {
      expect(css).toContain(`background: var(--event-${TINTS[id]}-tint)`);
    }
    expect(css).toContain("color: var(--text-main)");
  });

  test("lists every chip tint in the contrast test", () => {
    const contrast = readContrastTestSource();
    for (const { id } of CATEGORIES) {
      expect(contrast).toContain(`"${TINTS[id]}"`);
    }
  });
});
