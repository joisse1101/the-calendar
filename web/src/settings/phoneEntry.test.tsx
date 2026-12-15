import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { createMockServer } from "../api/mockServer";
import { CalendarApp } from "../editing/CalendarApp";
import { setViewportWidth } from "../test/mockViewport";
import { TEST_SESSION, TestSession } from "../test/session";

beforeEach(() => {
  window.history.replaceState(null, "", "/");
  setViewportWidth(390);
  localStorage.clear();
  vi.stubGlobal("fetch", createMockServer().fetch);
});

afterEach(() => {
  vi.unstubAllGlobals();
  setViewportWidth(1280);
  window.history.replaceState(null, "", "/");
});

function renderPhone(isAdmin: boolean) {
  render(
    <TestSession session={{ ...TEST_SESSION, isAdmin }}>
      <CalendarApp initialDate={new Date(2030, 2, 4)} initialView="month" />
    </TestSession>,
  );
}

const nav = () => screen.getByRole("navigation", { name: "Main" });
const settingsTab = () => within(nav()).getByText("Settings", { selector: "a, button" });
const pageTitle = () => screen.getByRole("heading", { level: 1 });
const menu = () => screen.queryByRole("group", { name: "Settings" });

describe("Phone entry: a member", () => {
  test("has a Settings tab after Changes that is a link to /settings", async () => {
    renderPhone(false);
    await screen.findByRole("grid");
    const labels = [...nav().querySelectorAll(".tab-bar__tab")].map((tab) => tab.textContent);
    expect(labels).toEqual(["Calendar", "Changes", "Settings"]);
    expect(within(nav()).getByRole("link", { name: "Settings" })).toHaveAttribute("href", "/settings");
  });

  test("goes straight to the Settings screen, with the tab current and the three sections", async () => {
    renderPhone(false);
    await screen.findByRole("grid");

    await userEvent.click(within(nav()).getByRole("link", { name: "Settings" }));

    expect(window.location.pathname).toBe("/settings");
    expect(pageTitle()).toHaveTextContent("Settings");
    expect(within(nav()).getByRole("link", { name: "Settings" })).toHaveAttribute("aria-current", "page");
    expect(within(nav()).getByRole("link", { name: "Calendar" })).not.toHaveAttribute("aria-current");
    const sections = screen.getAllByRole("heading", { level: 2 }).map((heading) => heading.textContent);
    expect(sections).toEqual(["Profile", "Your colour", "Appearance"]);
    expect(screen.getByRole("textbox", { name: "Your name" })).toHaveValue("alice");
    expect(screen.getByRole("switch", { name: "Dark mode" })).toBeInTheDocument();
    expect(screen.queryByRole("grid")).toBeNull();
    expect(screen.queryByText("Admin")).toBeNull();
    expect(screen.queryByRole("button", { name: "Previous" })).toBeNull();
  });

  test("shows the Settings screen after a reload on /settings", async () => {
    window.history.replaceState(null, "", "/settings");
    renderPhone(false);

    expect(await screen.findByRole("textbox", { name: "Your name" })).toBeInTheDocument();
    expect(pageTitle()).toHaveTextContent("Settings");
    expect(within(nav()).getByRole("link", { name: "Settings" })).toHaveAttribute("aria-current", "page");
  });

  test("keeps the calendar's view and date across a visit to Settings", async () => {
    renderPhone(false);
    await screen.findByRole("grid");
    await userEvent.click(screen.getByRole("radio", { name: "Week" }));
    await userEvent.click(screen.getByRole("button", { name: "Next" }));
    expect(pageTitle()).toHaveTextContent("11 to 17 Mar");

    await userEvent.click(within(nav()).getByRole("link", { name: "Settings" }));
    await userEvent.click(within(nav()).getByRole("link", { name: "Calendar" }));

    expect(window.location.pathname).toBe("/");
    expect(pageTitle()).toHaveTextContent("11 to 17 Mar");
    expect(screen.getByRole("radio", { name: "Week" })).toHaveAttribute("aria-checked", "true");
  });

  test("has no This device strip and no profile control", async () => {
    renderPhone(false);
    await screen.findByRole("grid");
    expect(screen.queryByText("This device")).toBeNull();
    expect(screen.queryByText(/This device:/)).toBeNull();
    expect(document.querySelector(".device-strip, .profile-control")).toBeNull();
  });
});

describe("Phone entry: an admin", () => {
  test("opens a menu with My Account and Admin without leaving the calendar", async () => {
    renderPhone(true);
    await screen.findByRole("grid");
    expect(settingsTab()).toHaveAttribute("aria-expanded", "false");
    expect(settingsTab().tagName).toBe("BUTTON");

    await userEvent.click(settingsTab());

    expect(settingsTab()).toHaveAttribute("aria-expanded", "true");
    expect(within(menu()!).getAllByRole("button").map((button) => button.textContent)).toEqual(["My Account", "Admin"]);
    expect(window.location.pathname).toBe("/");
    expect(screen.getByRole("grid")).toBeInTheDocument();
    expect(screen.queryByRole("textbox", { name: "Your name" })).toBeNull();
  });

  test("My Account opens the Settings screen with the tab current and an Admin label that is text", async () => {
    renderPhone(true);
    await screen.findByRole("grid");
    await userEvent.click(settingsTab());

    await userEvent.click(within(menu()!).getByRole("button", { name: "My Account" }));

    expect(window.location.pathname).toBe("/settings");
    expect(menu()).toBeNull();
    expect(pageTitle()).toHaveTextContent("Settings");
    expect(settingsTab()).toHaveAttribute("aria-current", "page");
    const label = screen.getByText("Admin");
    expect(label.closest("a, button")).toBeNull();
    expect(screen.queryByRole("link", { name: "Admin" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Admin" })).toBeNull();
  });

  test("Admin opens the admin page", async () => {
    renderPhone(true);
    await screen.findByRole("grid");
    await userEvent.click(settingsTab());

    await userEvent.click(within(menu()!).getByRole("button", { name: "Admin" }));

    expect(window.location.pathname).toBe("/admin");
    expect(await screen.findByRole("heading", { level: 1, name: "Admin" })).toBeInTheDocument();
  });

  test("Escape closes the menu and gives focus back to the tab", async () => {
    renderPhone(true);
    await screen.findByRole("grid");
    await userEvent.click(settingsTab());
    expect(menu()).not.toBeNull();

    await userEvent.keyboard("{Escape}");

    expect(menu()).toBeNull();
    expect(settingsTab()).toHaveFocus();
    expect(settingsTab()).toHaveAttribute("aria-expanded", "false");
    expect(window.location.pathname).toBe("/");
  });

  test("a press outside the menu closes it", async () => {
    renderPhone(true);
    await screen.findByRole("grid");
    await userEvent.click(settingsTab());

    await userEvent.click(screen.getByRole("button", { name: "Close menu" }));

    expect(menu()).toBeNull();
    expect(window.location.pathname).toBe("/");
  });

  test("shows the Settings screen with the tab current after a reload on /settings", async () => {
    window.history.replaceState(null, "", "/settings");
    renderPhone(true);

    expect(await screen.findByRole("textbox", { name: "Your name" })).toBeInTheDocument();
    expect(settingsTab()).toHaveAttribute("aria-current", "page");
    expect(menu()).toBeNull();
  });
});
