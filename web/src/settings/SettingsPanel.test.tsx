import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { createMockServer, type MockServer } from "../api/mockServer";
import { SessionProvider } from "../session/SessionProvider";
import { TEST_SESSION, TestSession } from "../test/session";
import { SettingsPanel } from "./SettingsPanel";

let server: MockServer;

beforeEach(() => {
  server = createMockServer();
  vi.stubGlobal("fetch", server.fetch);
  localStorage.clear();
  document.documentElement.setAttribute("data-theme", "light");
});

afterEach(() => vi.unstubAllGlobals());

/** The panel on a live session, so a saved answer replaces the names as it does in the app. */
async function renderPanel(adminLabel = false) {
  render(
    <SessionProvider>
      <SettingsPanel adminLabel={adminLabel} />
    </SessionProvider>,
  );
  await screen.findByRole("heading", { name: "Profile" });
}

function bubble(label: string | RegExp) {
  return screen.getByRole("button", { name: label });
}

describe("Settings sections", () => {
  test("shows the three sections in order with the field, twelve colours and the switch", async () => {
    await renderPanel();
    const headings = screen.getAllByRole("heading").map((heading) => heading.textContent);
    expect(headings).toEqual(["Profile", "Your colour", "Appearance"]);
    expect(screen.getByRole("textbox", { name: "Your name" })).toHaveValue("alice");
    expect(screen.getByRole("button", { name: "Save name" })).toBeInTheDocument();
    const group = screen.getByRole("group", { name: "Your colour" });
    expect(within(group).getAllByRole("button")).toHaveLength(12);
    expect(screen.getByRole("switch", { name: "Dark mode" })).toBeInTheDocument();
    expect(screen.getByText("This device")).toBeInTheDocument();
  });

  test("shows no admin label unless asked, and then as text only", async () => {
    await renderPanel();
    expect(screen.queryByText("Admin")).toBeNull();
  });

  test("shows the admin label beside an admin's name, not as a control", async () => {
    await renderPanel(true);
    const label = screen.getByText("Admin");
    expect(label.closest("button, a")).toBeNull();
  });
});

describe("Saving a name", () => {
  test("saves a name, shows the note and the new name everywhere", async () => {
    await renderPanel();
    const field = screen.getByRole("textbox", { name: "Your name" });
    await userEvent.clear(field);
    await userEvent.type(field, "Alice B");
    await userEvent.click(screen.getByRole("button", { name: "Save name" }));
    expect(await screen.findByRole("status")).toHaveTextContent("Saved. Your changes now show Alice B.");
    expect(screen.getByRole("img", { name: "Alice B" })).toBeInTheDocument();
    expect(screen.getByText("Alice B", { selector: "strong" })).toBeInTheDocument();
  });

  test("refuses an empty name without a request", async () => {
    await renderPanel();
    const before = server.requestCount();
    await userEvent.clear(screen.getByRole("textbox", { name: "Your name" }));
    await userEvent.click(screen.getByRole("button", { name: "Save name" }));
    expect(screen.getByRole("alert")).toHaveTextContent("Type a name.");
    expect(server.requestCount()).toBe(before);
  });

  test("says a name is taken and keeps the old one", async () => {
    await renderPanel();
    const field = screen.getByRole("textbox", { name: "Your name" });
    await userEvent.clear(field);
    await userEvent.type(field, "BOB");
    await userEvent.click(screen.getByRole("button", { name: "Save name" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Someone else has that name.");
    expect(screen.getByText("alice", { selector: "strong" })).toBeInTheDocument();
  });

  test("says the name was not saved when the server cannot be reached, and keeps the typing", async () => {
    await renderPanel();
    const field = screen.getByRole("textbox", { name: "Your name" });
    await userEvent.clear(field);
    await userEvent.type(field, "Alice B");
    server.failNext("network");
    await userEvent.click(screen.getByRole("button", { name: "Save name" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Could not save the name. Check the connection and try again.",
    );
    expect(field).toHaveValue("Alice B");
  });

  test("says a refused name is not valid", async () => {
    await renderPanel();
    await userEvent.type(screen.getByRole("textbox", { name: "Your name" }), "x");
    server.failNext(400);
    await userEvent.click(screen.getByRole("button", { name: "Save name" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("That name is not valid.");
  });

  test("editing the field clears the error and the note", async () => {
    await renderPanel();
    const field = screen.getByRole("textbox", { name: "Your name" });
    await userEvent.clear(field);
    await userEvent.click(screen.getByRole("button", { name: "Save name" }));
    expect(screen.getByRole("alert")).toBeInTheDocument();
    await userEvent.type(field, "Al");
    expect(screen.queryByRole("alert")).toBeNull();
    await userEvent.click(screen.getByRole("button", { name: "Save name" }));
    expect(await screen.findByRole("status")).toBeInTheDocument();
    await userEvent.type(field, "x");
    expect(screen.queryByRole("status")).toBeNull();
  });
});

describe("Choosing a colour", () => {
  test("marks the own colour and crosses out colours others hold", async () => {
    await renderPanel();
    expect(bubble("Blue")).toHaveAttribute("aria-pressed", "true");
    expect(bubble("Teal")).toHaveAttribute("aria-pressed", "false");
    expect(bubble("Purple, used by bob")).toBeDisabled();
    expect(bubble("Coral, used by carol")).toBeDisabled();
    expect(bubble("Teal")).toBeEnabled();
  });

  test("picks a free colour, marks it and recolours the badge", async () => {
    await renderPanel();
    await userEvent.click(bubble("Teal"));
    expect(await screen.findByRole("button", { name: "Teal", pressed: true })).toBeInTheDocument();
    expect(bubble("Blue")).toHaveAttribute("aria-pressed", "false");
    expect(screen.getByRole("img", { name: "alice" })).toHaveClass("person-teal");
  });

  test("crosses out a colour the server says was just taken and keeps the earlier one marked", async () => {
    await renderPanel();
    await userEvent.click(bubble("Teal"));
    await screen.findByRole("button", { name: "Teal", pressed: true });
    // bob takes amber behind this page's back
    await server.fetchAs("bob")("/api/me", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ colour: "amber" }),
    });
    await userEvent.click(bubble("Amber"));
    expect(await screen.findByRole("alert")).toHaveTextContent("That colour was just taken. Pick another.");
    expect(bubble(/^Amber/)).toBeDisabled();
    expect(bubble("Teal")).toHaveAttribute("aria-pressed", "true");
  });

  test("shows no bubble marked for a person with no colour", () => {
    const names = TEST_SESSION.names.map((entry) => (entry.id === 1 ? { ...entry, colour: null } : entry));
    render(
      <TestSession session={{ ...TEST_SESSION, names }}>
        <SettingsPanel />
      </TestSession>,
    );
    const group = screen.getByRole("group", { name: "Your colour" });
    for (const button of within(group).getAllByRole("button")) {
      expect(button).toHaveAttribute("aria-pressed", "false");
    }
    expect(within(group).getByRole("button", { name: "Teal" })).toBeEnabled();
    expect(screen.getByRole("img", { name: "alice" })).toHaveClass("person-none");
  });

  test("names every bubble in text and does not rely on colour alone", async () => {
    await renderPanel();
    const group = screen.getByRole("group", { name: "Your colour" });
    for (const button of within(group).getAllByRole("button")) {
      expect(button).toHaveAccessibleName();
      expect(button).toHaveAttribute("title", button.getAttribute("aria-label"));
      expect(button).toHaveTextContent("");
    }
  });

  test("says the colour was not saved when the server cannot be reached", async () => {
    await renderPanel();
    server.failNext("network");
    await userEvent.click(bubble("Teal"));
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Could not save the colour. Check the connection and try again.",
    );
    expect(bubble("Blue")).toHaveAttribute("aria-pressed", "true");
  });
});

describe("Dark mode in Settings", () => {
  test("switches the theme at once and keeps the choice", async () => {
    await renderPanel();
    const toggle = screen.getByRole("switch", { name: "Dark mode" });
    expect(toggle).toHaveAttribute("aria-checked", "false");
    await userEvent.click(toggle);
    expect(toggle).toHaveAttribute("aria-checked", "true");
    expect(document.documentElement.getAttribute("data-theme")).toBe("dark");
    expect(localStorage.getItem("calendar-theme")).toBe("dark");
    await userEvent.click(toggle);
    expect(document.documentElement.getAttribute("data-theme")).toBe("light");
  });

  test("switches by keyboard and still works when storage throws", async () => {
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("blocked");
    });
    await renderPanel();
    screen.getByRole("switch", { name: "Dark mode" }).focus();
    await userEvent.keyboard("{Enter}");
    expect(document.documentElement.getAttribute("data-theme")).toBe("dark");
    vi.restoreAllMocks();
  });
});
