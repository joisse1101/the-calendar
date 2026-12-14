import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeAll, beforeEach, describe, expect, test, vi } from "vitest";
import { createMockServer } from "../api/mockServer";
import { CalendarApp } from "../editing/CalendarApp";
import { setViewportWidth } from "../test/mockViewport";
import { TEST_SESSION, TestSession } from "../test/session";

beforeAll(() => {
  HTMLDialogElement.prototype.showModal = function showModal(this: HTMLDialogElement) {
    this.setAttribute("open", "");
  };
  HTMLDialogElement.prototype.close = function close(this: HTMLDialogElement) {
    this.removeAttribute("open");
  };
});

beforeEach(() => {
  vi.stubGlobal("fetch", createMockServer().fetch);
});

afterEach(() => {
  vi.unstubAllGlobals();
  setViewportWidth(1280);
});

function renderApp(isAdmin: boolean) {
  render(
    <TestSession session={{ ...TEST_SESSION, isAdmin }}>
      <CalendarApp initialDate={new Date(2030, 2, 4)} initialView="month" />
    </TestSession>,
  );
}

const WIDTHS = [1280, 768, 390];
const adminLink = () => screen.queryByRole("link", { name: "Admin" });

/** The indicator is text: nothing in it can be pressed apart from the Admin link and the phone's dark mode switch. */
function indicator(): HTMLElement {
  const found = document.querySelector<HTMLElement>(".device-account, .device-strip");
  if (!found) throw new Error("no name indicator");
  return found;
}

describe.each(WIDTHS)("at %i px", (width) => {
  beforeEach(() => {
    setViewportWidth(width);
  });

  test("an admin sees the fixed name and the Admin link", () => {
    renderApp(true);

    expect(indicator()).toHaveTextContent(width < 640 ? "This device: alice" : "This devicealice");
    expect(indicator().querySelector("button:not([role=switch])")).toBeNull();
    expect(adminLink()).toHaveAttribute("href", "/admin");
  });

  test("a member sees the fixed name and no Admin link", () => {
    renderApp(false);

    expect(indicator()).toHaveTextContent("alice");
    expect(adminLink()).toBeNull();
  });

  test("the phone strip holds the Dark switch and wider screens do not", () => {
    renderApp(true);

    const dark = screen.queryByRole("switch", { name: "Dark" });
    if (width < 640) expect(indicator()).toContainElement(dark);
    else expect(dark).toBeNull();
  });

  test("an admin's Admin link leads to the admin route, keeping the query", async () => {
    window.history.replaceState(null, "", "/?date=2030-03-04&view=month");
    renderApp(true);

    await userEvent.click(screen.getByRole("link", { name: "Admin" }));

    expect(window.location.pathname).toBe("/admin");
    expect(window.location.search).toBe("?date=2030-03-04&view=month");
  });

  test("a member opening /admin gets the calendar, with the address replaced by /", async () => {
    window.history.replaceState(null, "", "/admin");
    const entries = window.history.length;

    renderApp(false);

    await waitFor(() => expect(window.location.pathname).toBe("/"));
    expect(window.history.length).toBe(entries);
    expect(await screen.findByRole("grid")).toBeInTheDocument();
  });

  test("an admin stays on /admin", async () => {
    window.history.replaceState(null, "", "/admin");

    renderApp(true);

    expect(await screen.findByRole("heading", { level: 1, name: "Admin" })).toBeInTheDocument();
    expect(screen.queryByRole("grid")).toBeNull();
    expect(window.location.pathname).toBe("/admin");
  });
});
