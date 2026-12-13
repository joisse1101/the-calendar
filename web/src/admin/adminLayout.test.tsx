import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeAll, beforeEach, describe, expect, test, vi } from "vitest";
import { createMockServer, type MockServer } from "../api/mockServer";
import { readComponentCss } from "../components/cssRules";
import { CalendarApp } from "../editing/CalendarApp";
import { setViewportWidth } from "../test/mockViewport";
import { TestSession } from "../test/session";

beforeAll(() => {
  HTMLDialogElement.prototype.showModal = function showModal(this: HTMLDialogElement) {
    this.setAttribute("open", "");
  };
  HTMLDialogElement.prototype.close = function close(this: HTMLDialogElement) {
    this.removeAttribute("open");
  };
});

let server: MockServer;

beforeEach(() => {
  server = createMockServer();
  vi.stubGlobal("fetch", server.fetch);
  window.history.replaceState(null, "", "/admin");
});

afterEach(() => {
  vi.unstubAllGlobals();
  setViewportWidth(1280);
});

async function renderAt(width: number) {
  setViewportWidth(width);
  render(<CalendarApp />, { wrapper: TestSession });
  await screen.findByRole("heading", { name: "Names and devices" });
}

const panel = (name: string) => screen.queryByRole("region", { name });
const tabs = () => screen.queryByRole("radiogroup", { name: "Admin section" });
const openTab = (name: string) => userEvent.click(within(tabs()!).getByRole("radio", { name }));
const sheet = () => document.querySelector(".sheet");

describe("at 1440 px", () => {
  test("shows names, the two actions and the log together, without tabs", async () => {
    await renderAt(1440);

    expect(tabs()).toBeNull();
    expect(panel("Names and devices")).toBeInTheDocument();
    expect(panel("Admin log")).toBeInTheDocument();
    const rail = screen.getByRole("complementary");
    expect(within(rail).getByRole("button", { name: "Add new name" })).toBeInTheDocument();
    expect(within(rail).getByRole("button", { name: "Register a device" })).toBeInTheDocument();
    // The "A" is the badge's initial.
    expect(screen.getByRole("banner")).toHaveTextContent("The CalendarAdminBack to calendarAThis devicealice");
  });

  test("opens the register form as a dialog, not a sheet", async () => {
    await renderAt(1440);

    await userEvent.click(screen.getByRole("button", { name: "Register a device" }));

    expect(screen.getByRole("dialog", { name: "Register a device" }).tagName).toBe("DIALOG");
    expect(sheet()).toBeNull();
  });
});

describe.each([768, 390])("at %i px", (width) => {
  test("opens on the Names tab, with one part at a time", async () => {
    await renderAt(width);

    expect(within(tabs()!).getAllByRole("radio").map((tab) => tab.textContent)).toEqual(["Names", "Actions", "Log"]);
    expect(within(tabs()!).getByRole("radio", { name: "Names" })).toBeChecked();
    expect(panel("Names and devices")).toBeInTheDocument();
    expect(panel("Actions")).toBeNull();
    expect(panel("Admin log")).toBeNull();

    await openTab("Actions");

    expect(panel("Actions")).toHaveTextContent("Add a person's name, or register a new device to one.");
    expect(panel("Names and devices")).toBeNull();

    await openTab("Log");

    expect(panel("Admin log")).toBeInTheDocument();
    expect(panel("Actions")).toBeNull();
  });

  test("shows no calendar tab bar", async () => {
    await renderAt(width);

    expect(screen.queryByRole("navigation", { name: "Main" })).toBeNull();
  });

  test("says what was registered above the open tab", async () => {
    await renderAt(width);
    const code = server.addWaitingDevice();
    await openTab("Actions");
    await userEvent.click(screen.getByRole("button", { name: "Register a device" }));
    const dialog = screen.getByRole("dialog", { name: "Register a device" });
    await userEvent.type(within(dialog).getByLabelText("Security code"), code);
    await userEvent.type(within(dialog).getByLabelText("Device name"), "Kitchen tablet");
    await userEvent.click(within(dialog).getByRole("radio", { name: "bob" }));

    await userEvent.click(within(dialog).getByRole("button", { name: "Register device" }));

    expect(await screen.findByText("Kitchen tablet is registered to bob.")).toBeInTheDocument();
    await openTab("Log");
    expect(screen.getByText("Kitchen tablet is registered to bob.")).toBeInTheDocument();
  });
});

describe("the header below 1024 px", () => {
  test("on a tablet keeps the brand, the back link and the name", async () => {
    await renderAt(768);

    expect(screen.getByRole("banner")).toHaveTextContent("The CalendarAdminBack to calendarAThis devicealice");
  });

  test("on a phone has only the title and the link to the calendar", async () => {
    await renderAt(390);

    expect(screen.getByRole("banner")).toHaveTextContent(/^AdminCalendar$/);
    expect(screen.getByRole("link", { name: "Calendar" })).toHaveAttribute("href", "/");
    expect(screen.queryByText("This device")).toBeNull();
  });
});

describe.each(["Add new name", "Register a device"])("the %s dialog on a phone", (title) => {
  test("is a bottom sheet that Escape closes, returning focus to the button", async () => {
    await renderAt(390);
    await openTab("Actions");
    const opener = screen.getByRole("button", { name: title });

    await userEvent.click(opener);

    expect(sheet()).toContainElement(screen.getByRole("dialog", { name: title }));
    await userEvent.keyboard("{Escape}");
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(opener).toHaveFocus();
  });
});

describe.each([1440, 390])("the dialog's intro at %i px", (width) => {
  test.each([
    ["Register a device", true],
    ["Add new name", false],
  ])("marks the %s dialog as having one: %s", async (title, hasIntro) => {
    await renderAt(width);
    if (width < 1024) await openTab("Actions");

    await userEvent.click(screen.getByRole("button", { name: title }));

    const dialog = screen.getByRole("dialog", { name: title });
    expect(dialog.classList.contains("admin-dialog--intro")).toBe(hasIntro);
  });
});

describe("stylesheet", () => {
  const css = readComponentCss("../admin/AdminPage");

  test("puts a name's switch and button on their own line at phone width", () => {
    const phone = css.slice(css.indexOf("@media (max-width: 639px)"));

    expect(phone).toMatch(/\.admin-person__controls\s*\{[^}]*flex:\s*1 0 100%;/);
  });

  test("draws the smaller icon on the two action buttons", () => {
    expect(css).toMatch(/\.admin-actions__button \.icon\s*\{[^}]*width:\s*var\(--icon-size-sm\);/);
  });

  test("sets a dialog's intro close under its title", () => {
    expect(css).toMatch(/\.admin-dialog--intro > \.event-form__title\s*\{[^}]*margin-bottom:\s*var\(--space-1\);/);
    expect(css).toMatch(/\.sheet__panel\.admin-dialog--intro\s*\{[^}]*gap:\s*var\(--space-1\);/);
    expect(css).toMatch(/\.sheet__panel\.admin-dialog \.event-form__form\s*\{[^}]*gap:\s*var\(--sheet-gap\);/);
  });

  test("centres one narrow column below 1024 px", () => {
    expect(css).toMatch(/\.admin-page__column\s*\{[^}]*max-width:\s*var\(--admin-column-width\);[^}]*margin:\s*0 auto;/);
  });
});
