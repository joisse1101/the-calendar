import { render, screen } from "@testing-library/react";
import { describe, expect, test } from "vitest";
import { readComponentCss } from "./cssRules";
import { EventChip } from "./EventChip";

describe("EventChip", () => {
  test("puts a dot, the time and the title on one line", () => {
    const { container } = render(
      <button type="button">
        <EventChip title="Planning" time="09:00" />
      </button>,
    );
    expect(screen.getByRole("button", { name: "09:00 Planning" })).toBeInTheDocument();
    const chip = container.querySelector(".event-chip")!;
    expect([...chip.children].map((c) => c.className)).toEqual([
      "event-chip__dot",
      "event-chip__time",
      "event-chip__title",
    ]);
    expect(chip.querySelector(".event-chip__dot")).toHaveAttribute("aria-hidden", "true");
  });

  test("leaves the time out when none is given", () => {
    const { container } = render(<EventChip title="Planning" />);
    expect(container.querySelector(".event-chip__time")).toBeNull();
    expect(container.textContent).toBe("Planning");
  });

  test("tints the chip with the accent colour and writes in the main text colour", () => {
    const css = readComponentCss("EventChip");
    expect(css).toContain("background: color-mix(in srgb, var(--brand-accent) 18%, transparent)");
    expect(css).toContain("color: var(--text-main)");
    expect(css).not.toContain("--text-muted");
  });
});
