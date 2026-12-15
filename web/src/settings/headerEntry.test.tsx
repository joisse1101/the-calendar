import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeAll, beforeEach, describe, expect, test, vi } from "vitest";
import { createMockServer } from "../api/mockServer";
import { CalendarApp } from "../editing/CalendarApp";
import { SessionProvider } from "../session/SessionProvider";
import { setViewportWidth } from "../test/mockViewport";
import { TEST_SESSION, TestSession } from "../test/session";

// jsdom does not implement the modal methods of <dialog>, so stub them.
beforeAll(() => {
  HTMLDialogElement.prototype.showModal = function showModal(this: HTMLDialogElement) {
    this.setAttribute("open", "");
  };
  HTMLDialogElement.prototype.close = function close(this: HTMLDialogElement) {
    this.removeAttribute("open");
  };
});

beforeEach(() => {
  window.history.replaceState(null, "", "/");
  localStorage.clear();
  vi.stubGlobal("fetch", createMockServer().fetch);
});

afterEach(() => {
  vi.unstubAllGlobals();
  setViewportWidth(1280);
  window.history.replaceState(null, "", "/");
});

function renderApp(isAdmin: boolean) {
  render(
    <TestSession session={{ ...TEST_SESSION, isAdmin }}>
      <CalendarApp initialDate={new Date(2030, 2, 4)} initialView="month" />
    </TestSession>,
  );
}

const profile = () => screen.getByRole("button", { name: /^This device\s*alice, settings$/ });
const dialog = () => screen.queryByRole("dialog", { name: "Settings" });
const menu = () => screen.queryByRole("group", { name: "Settings" });

describe.each([1440, 768])("Tablet and desktop entry at %i px", (width) => {
  beforeEach(() => setViewportWidth(width));

  test("a member's profile control shows the badge, This device and the name, and opens Settings at once", async () => {
    renderApp(false);
    await screen.findByRole("grid");
    expect(profile()).toHaveTextContent("This devicealice");
    expect(profile()).not.toHaveAttribute("aria-expanded");
    expect(within(profile()).queryByRole("img")).toBeNull();

    await userEvent.click(profile());

    expect(menu()).toBeNull();
    const open = dialog()!;
    expect(within(open).getByRole("heading", { level: 2, name: "Settings" })).toBeInTheDocument();
    const sections = within(open).getAllByRole("heading", { level: 3 }).map((heading) => heading.textContent);
    expect(sections).toEqual(["Profile", "Your colour", "Appearance"]);
    expect(within(open).getByRole("textbox", { name: "Your name" })).toBeInTheDocument();
    expect(within(open).getByRole("switch", { name: "Dark mode" })).toBeInTheDocument();
    expect(within(open).getByRole("button", { name: "Done" })).toBeInTheDocument();
    expect(within(open).queryByText("Admin")).toBeNull();
  });

  test("Done closes the dialog and gives focus back to the profile control", async () => {
    renderApp(false);
    await screen.findByRole("grid");
    await userEvent.click(profile());

    await userEvent.click(within(dialog()!).getByRole("button", { name: "Done" }));

    expect(dialog()).toBeNull();
    expect(profile()).toHaveFocus();
  });

  test("Escape closes the dialog and gives focus back to the profile control", async () => {
    renderApp(false);
    await screen.findByRole("grid");
    await userEvent.click(profile());
    expect(dialog()).not.toBeNull();

    await userEvent.keyboard("{Escape}");

    expect(dialog()).toBeNull();
    expect(profile()).toHaveFocus();
  });

  test("an admin's profile control opens a menu first, leaving the page as it was", async () => {
    renderApp(true);
    await screen.findByRole("grid");
    expect(profile()).toHaveAttribute("aria-expanded", "false");

    await userEvent.click(profile());

    expect(profile()).toHaveAttribute("aria-expanded", "true");
    expect(within(menu()!).getAllByRole("button").map((button) => button.textContent)).toEqual(["My Account", "Admin"]);
    expect(dialog()).toBeNull();
    expect(window.location.pathname).toBe("/");
  });

  test("My Account opens the dialog, and Done returns focus to the profile control", async () => {
    renderApp(true);
    await screen.findByRole("grid");
    await userEvent.click(profile());

    await userEvent.click(within(menu()!).getByRole("button", { name: "My Account" }));

    expect(menu()).toBeNull();
    expect(dialog()).not.toBeNull();
    expect(window.location.pathname).toBe("/");
    await userEvent.click(within(dialog()!).getByRole("button", { name: "Done" }));
    expect(dialog()).toBeNull();
    expect(profile()).toHaveFocus();
  });

  test("Admin opens the admin page, whose profile control opens the dialog directly", async () => {
    renderApp(true);
    await screen.findByRole("grid");
    await userEvent.click(profile());

    await userEvent.click(within(menu()!).getByRole("button", { name: "Admin" }));

    expect(window.location.pathname).toBe("/admin");
    expect(await screen.findByRole("heading", { level: 1, name: "Admin" })).toBeInTheDocument();
    expect(profile()).not.toHaveAttribute("aria-expanded");
    await userEvent.click(profile());
    expect(menu()).toBeNull();
    expect(dialog()).not.toBeNull();
    await userEvent.keyboard("{Escape}");
    expect(dialog()).toBeNull();
    expect(profile()).toHaveFocus();
  });

  test("Escape closes the menu, and a press outside closes it too, each returning focus", async () => {
    renderApp(true);
    await screen.findByRole("grid");
    await userEvent.click(profile());

    await userEvent.keyboard("{Escape}");
    expect(menu()).toBeNull();
    expect(profile()).toHaveFocus();
    expect(profile()).toHaveAttribute("aria-expanded", "false");

    await userEvent.click(profile());
    await userEvent.click(screen.getByRole("button", { name: "Close menu" }));
    expect(menu()).toBeNull();
    expect(dialog()).toBeNull();
    expect(window.location.pathname).toBe("/");
  });

  test("the header has no Dark mode control, no Admin button or link, and no strip", async () => {
    renderApp(true);
    await screen.findByRole("grid");
    const header = screen.getByRole("banner");

    expect(within(header).queryByRole("button", { name: "Dark mode" })).toBeNull();
    expect(within(header).queryByRole("switch")).toBeNull();
    expect(within(header).queryByRole("button", { name: "Admin" })).toBeNull();
    expect(within(header).queryByRole("link", { name: "Admin" })).toBeNull();
    expect(within(header).queryByText("Admin")).toBeNull();
    expect(document.querySelector(".device-strip, .device-account")).toBeNull();
    expect(screen.queryByRole("navigation", { name: "Main" })).toBeNull();
  });

  test("the settings route shows the calendar, not a Settings screen", async () => {
    window.history.replaceState(null, "", "/settings");
    renderApp(false);

    expect(await screen.findByRole("grid")).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("March 2030");
    expect(screen.queryByRole("textbox", { name: "Your name" })).toBeNull();
    expect(dialog()).toBeNull();
  });

  test("a saved name shows in the profile control at once", async () => {
    render(
      <SessionProvider>
        <CalendarApp initialDate={new Date(2030, 2, 4)} initialView="month" />
      </SessionProvider>,
    );
    await screen.findByRole("grid");
    await userEvent.click(profile());
    await userEvent.click(within(menu()!).getByRole("button", { name: "My Account" }));
    const field = within(dialog()!).getByRole("textbox", { name: "Your name" });
    await userEvent.clear(field);
    await userEvent.type(field, "Alice B");

    await userEvent.click(within(dialog()!).getByRole("button", { name: "Save name" }));

    expect(await within(dialog()!).findByRole("status")).toHaveTextContent("Saved. Your changes now show Alice B.");
    expect(screen.getByRole("button", { name: /^This device\s*Alice B, settings$/ })).toBeInTheDocument();
  });
});
