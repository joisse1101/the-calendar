import { render, screen } from "@testing-library/react";
import { describe, expect, test } from "vitest";
import { CATEGORIES } from "./categories";
import { readComponentCss, readContrastTestSource } from "./cssRules";
import { EventChip } from "./EventChip";

describe("EventChip", () => {
  test("offers Work, Social, Home, Travel and Other", () => {
    expect(CATEGORIES.map((c) => c.label)).toEqual(["Work", "Social", "Home", "Travel", "Other"]);
  });

  test("puts a dot, the time and the title on one line, with the category announced", () => {
    const { container } = render(
      <button type="button">
        <EventChip title="Planning" category="work" time="09:00" />
      </button>,
    );
    expect(screen.getByRole("button", { name: "09:00 Planning, Work" })).toBeInTheDocument();
    const chip = container.querySelector(".event-chip--work")!;
    expect([...chip.children].map((c) => c.className)).toEqual([
      "event-chip__dot",
      "event-chip__time",
      "event-chip__title",
      "event-chip__category",
    ]);
    expect(chip.querySelector(".event-chip__dot")).toHaveAttribute("aria-hidden", "true");
  });

  test("leaves the time out when none is given", () => {
    const { container } = render(<EventChip title="Planning" category="home" />);
    expect(container.querySelector(".event-chip__time")).toBeNull();
    expect(container.textContent).toBe("Planning, Home");
  });

  test("shows an older category in the Other style with its own text", () => {
    const { container } = render(<EventChip title="Lunch" category="meeting" />);
    expect(container.textContent).toContain("meeting");
    expect(container.querySelector(".event-chip--other")).not.toBeNull();
  });

  test("uses the dot and tint of its category for every category, with the main text colour", () => {
    const css = readComponentCss("EventChip");
    for (const { id } of CATEGORIES) {
      expect(css).toContain(`--dot: var(--event-${id});`);
      expect(css).toContain(`background: var(--event-${id}-tint)`);
    }
    expect(css).toContain("color: var(--text-main)");
  });

  test("lists every chip tint in the contrast test", () => {
    const contrast = readContrastTestSource();
    for (const { id } of CATEGORIES) {
      expect(contrast).toContain(`"${id}"`);
    }
  });
});
