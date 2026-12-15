import { render, screen } from "@testing-library/react";
import { describe, expect, test } from "vitest";
import type { Session } from "../session/SessionContext";
import { TEST_SESSION, TestSession } from "../test/session";
import { readComponentCss } from "./cssRules";
import { EventChip } from "./EventChip";

const FIVE: Session = {
  ...TEST_SESSION,
  names: ["alice", "bob", "carol", "dave", "erin"].map((name, index) => ({
    id: index + 1,
    name,
    isDisabled: false,
    colour: (["blue", "purple", "coral", "lime", "pink"] as const)[index],
  })),
};

function renderChip(chip: React.ReactElement) {
  return render(<TestSession session={FIVE}>{chip}</TestSession>).container.querySelector(".event-chip")!;
}

function classesOf(elements: Iterable<Element>): string[] {
  return [...elements].map((element) => element.className);
}

describe("EventChip", () => {
  test("puts the marks, the time and the title on one line", () => {
    const chip = renderChip(<EventChip title="Planning" time="09:00" people={[1]} />);
    expect(classesOf(chip.children)).toEqual(["pmarks", "event-chip__time", "event-chip__title"]);
    expect(chip).toHaveClass("person-blue");
  });

  test("stacks the marks and the time above the title", () => {
    const chip = renderChip(<EventChip title="Planning" time="09:00" people={[2]} stacked />);
    expect(classesOf(chip.children)).toEqual(["event-chip__top", "event-chip__title"]);
    expect(classesOf(chip.firstElementChild!.children)).toEqual(["pmarks", "event-chip__time"]);
    expect(chip).toHaveClass("event-chip--stacked", "person-purple");
  });

  test("leaves the time out when none is given", () => {
    const chip = renderChip(<EventChip title="Planning" people={[]} />);
    expect(chip.querySelector(".event-chip__time")).toBeNull();
    expect(chip.textContent).toBe("Planning");
  });

  test("writes nothing on a blank chip and keeps the colour", () => {
    const chip = renderChip(<EventChip title="Planning" time="09:00" people={[1]} stacked isBlank />);
    expect(classesOf(chip.children)).toEqual(["event-chip__title"]);
    expect(chip.textContent).toBe(" ");
    expect(chip).toHaveClass("person-blue");
    expect(chip).not.toHaveClass("event-chip--stacked");
  });

  test("names the person in its accessible text beside the title", () => {
    const chip = renderChip(<EventChip title="Planning" people={[1]} />);
    expect(chip).toHaveTextContent("Planning");
    expect(screen.getByRole("img", { name: "alice" })).toHaveAttribute("title", "alice");
  });

  test("is neutral for a person with no colour and follows a colour change", () => {
    const withColour = (colour: "red" | null): Session => ({
      ...TEST_SESSION,
      names: [{ id: 1, name: "alice", isDisabled: false, colour }],
    });
    const { container, rerender } = render(<TestSession session={withColour(null)}><EventChip title="Planning" people={[1]} /></TestSession>);
    expect(container.querySelector(".event-chip")).toHaveClass("person-none");
    rerender(<TestSession session={withColour("red")}><EventChip title="Planning" people={[1]} /></TestSession>);
    expect(container.querySelector(".event-chip")).toHaveClass("person-red");
  });

  test("keeps the several-people colour for a person the session does not list", () => {
    const chip = renderChip(<EventChip title="Planning" people={[99]} />);
    expect(chip).toHaveClass("p-many");
  });

  test("shows a group icon on the accent colour for Everyone", () => {
    const chip = renderChip(<EventChip title="Planning" people={[]} />);
    expect(chip).toHaveClass("p-all");
    expect(screen.getByRole("img", { name: "Everyone" }).querySelector(".pmark.p-all svg")).not.toBeNull();
  });

  test("shows three marks and +1 for four people, on the neutral colour", () => {
    const chip = renderChip(<EventChip title="Planning" people={[1, 2, 3, 4]} />);
    expect(chip).toHaveClass("p-many");
    expect(classesOf(chip.querySelectorAll(".pmark"))).toEqual(["pmark person-blue", "pmark person-purple", "pmark person-coral"]);
    expect(chip.querySelector(".pmore")).toHaveTextContent("+1");
  });

  test("tints the chip with its colour and writes muted time text except on Everyone's", () => {
    const css = readComponentCss("EventChip");
    expect(css).toContain("background: color-mix(in srgb, var(--pc) 18%, transparent)");
    expect(css).toContain("color: var(--text-main)");
    expect(css).toMatch(/\.event-chip\.p-all \.event-chip__time\s*\{\s*color:\s*var\(--text-main\);/);
  });
});
