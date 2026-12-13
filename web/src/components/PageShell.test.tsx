import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, test, vi } from "vitest";
import { CATEGORIES } from "./categories";
import { readComponentCss } from "./cssRules";
import { DeviceAccount } from "./DeviceAccount";
import { PageShell } from "./PageShell";
import { setViewportWidth } from "../test/mockViewport";

describe("PageShell", () => {
  test("holds every header control around the period title", async () => {
    const navigation = { onPrevious: vi.fn(), onNext: vi.fn(), onToday: vi.fn() };
    render(
      <PageShell
        title="December 2026"
        navigation={navigation}
        views={<div role="radiogroup" aria-label="View" />}
        account={<DeviceAccount name="alice" isAdmin onOpenAdmin={vi.fn()} />}
        action={<button type="button">Add event</button>}
      >
        content
      </PageShell>,
    );
    const header = screen.getByRole("banner");
    expect(within(header).getByText("The Calendar")).toBeTruthy();
    expect(within(header).getByRole("heading", { level: 1, name: "December 2026" })).toBeTruthy();
    expect(within(header).getByRole("radiogroup", { name: "View" })).toBeTruthy();
    expect(within(header).getByText("This device")).toBeTruthy();
    expect(within(header).getByRole("link", { name: "Admin" })).toBeTruthy();
    for (const name of ["Dark mode", "Add event"]) {
      expect(within(header).getByRole("button", { name })).toBeTruthy();
    }
    for (const name of ["Previous", "Next", "Today"]) await userEvent.click(within(header).getByRole("button", { name }));
    expect(navigation.onPrevious).toHaveBeenCalledTimes(1);
    expect(navigation.onNext).toHaveBeenCalledTimes(1);
    expect(navigation.onToday).toHaveBeenCalledTimes(1);
  });

  test("leaves out the controls it is not given", () => {
    render(<PageShell title="Changes" />);
    expect(screen.queryByText("This device")).toBeNull();
    expect(screen.queryByRole("button", { name: "Previous" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Today" })).toBeNull();
  });

  test("renders its children in the content area and the aside outside it", () => {
    render(
      <PageShell title="December 2026" aside={<aside>side panel</aside>}>
        hello content
      </PageShell>,
    );
    expect(within(screen.getByRole("main")).getByText("hello content")).toBeTruthy();
    expect(within(screen.getByRole("main")).queryByText("side panel")).toBeNull();
    expect(screen.getByRole("complementary")).toHaveTextContent("side panel");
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
