import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, test, vi } from "vitest";
import { setViewportWidth } from "../test/mockViewport";
import { TestSession } from "../test/session";
import { ProfileControl } from "../settings/ProfileControl";
import { PageShell } from "./PageShell";

afterEach(() => setViewportWidth(1280));

function renderShell() {
  const navigation = { onPrevious: vi.fn(), onNext: vi.fn(), onToday: vi.fn() };
  render(
    <TestSession>
      <PageShell
        title="December 2026"
        navigation={navigation}
        views={<div role="radiogroup" aria-label="View" />}
        account={<ProfileControl onOpenAdmin={vi.fn()} />}
        action={<button type="button">Add event</button>}
      >
        content
      </PageShell>
    </TestSession>,
  );
  return navigation;
}

describe("PageShell", () => {
  test("holds every header control around the period title, and no dark mode or Admin control", async () => {
    const navigation = renderShell();
    const header = screen.getByRole("banner");
    expect(within(header).getByText("The Calendar")).toBeTruthy();
    expect(within(header).getByRole("heading", { level: 1, name: "December 2026" })).toBeTruthy();
    expect(within(header).getByRole("radiogroup", { name: "View" })).toBeTruthy();
    expect(within(header).getByRole("button", { name: /^This devicealice, settings$/ })).toBeTruthy();
    expect(within(header).getByRole("button", { name: "Add event" })).toBeTruthy();
    expect(within(header).queryByRole("button", { name: "Dark mode" })).toBeNull();
    expect(within(header).queryByRole("button", { name: "Admin" })).toBeNull();
    expect(within(header).queryByRole("link", { name: "Admin" })).toBeNull();
    for (const name of ["Previous", "Next", "Today"]) await userEvent.click(within(header).getByRole("button", { name }));
    expect(navigation.onPrevious).toHaveBeenCalledTimes(1);
    expect(navigation.onNext).toHaveBeenCalledTimes(1);
    expect(navigation.onToday).toHaveBeenCalledTimes(1);
  });

  test("on a phone the header leaves out the profile control, and no strip sits below it", () => {
    setViewportWidth(390);
    renderShell();
    expect(within(screen.getByRole("banner")).queryByRole("button", { name: /settings/ })).toBeNull();
    expect(screen.queryByText("This device")).toBeNull();
    expect(document.querySelector(".device-strip")).toBeNull();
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
