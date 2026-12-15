import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeAll, beforeEach, describe, expect, test, vi } from "vitest";
import { registerDevice } from "../api/client";
import { createMockServer, type MockServer } from "../api/mockServer";
import { CalendarApp } from "../editing/CalendarApp";
import { SessionProvider } from "../session/SessionProvider";
import { TEST_SESSION, TestSession } from "../test/session";

const EMPTY_LOG = "No admin actions yet. Registering a device or changing a name shows up here.";
const NO_SUCH_CODE = "No device is showing that code. Check the screen and try again.";

// jsdom does not implement the modal methods of <dialog>, so stub them.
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
  vi.useRealTimers();
  vi.unstubAllGlobals();
  document.documentElement.removeAttribute("data-theme");
});

async function renderPage(isAdmin = true) {
  render(
    <TestSession session={{ ...TEST_SESSION, isAdmin }}>
      <CalendarApp />
    </TestSession>,
  );
  if (isAdmin) await screen.findByRole("heading", { name: "Names and devices" });
}

/** Registers a waiting device as this admin does, so it is listed under `nameId` and logged. */
async function addDeviceTo(nameId: number, label: string) {
  await registerDevice({ code: server.addWaitingDevice(), label, nameId });
}

const row = (name: string) => screen.getByRole("group", { name });
const devicesOf = (name: string) => screen.getByRole("list", { name: `Devices of ${name}` });
const adminSwitch = (name: string) => within(row(name)).getByRole("switch", { name: "Admin" });
const logPanel = () => screen.getByRole("region", { name: "Admin log" });
/** Each entry's sentence, without the badge and the time. */
const logLines = () =>
  within(logPanel())
    .queryAllByRole("listitem")
    .map((item) => item.querySelector(".change-list__body > span")?.textContent);
const press = (name: string) => userEvent.click(screen.getByRole("button", { name }));
const dialogNamed = (name: string) => screen.getByRole("dialog", { name });

async function openRegister() {
  await press("Register a device");
  return dialogNamed("Register a device");
}

async function fillRegister(code: string, label: string, name?: string) {
  const dialog = await openRegister();
  if (code) await userEvent.type(within(dialog).getByLabelText("Security code"), code);
  if (label) await userEvent.type(within(dialog).getByLabelText("Device name"), label);
  if (name) await userEvent.click(within(dialog).getByRole("radio", { name }));
  await userEvent.click(within(dialog).getByRole("button", { name: "Register device" }));
  return dialog;
}

async function addNameNamed(name: string) {
  await press("Add new name");
  const dialog = dialogNamed("Add new name");
  if (name) await userEvent.type(within(dialog).getByLabelText("Name"), name);
  await userEvent.click(within(dialog).getByRole("button", { name: "Add name" }));
  return dialog;
}

describe("who reaches the admin page", () => {
  test("a member opening /admin is sent to the calendar without any admin request", async () => {
    await renderPage(false);

    await waitFor(() => expect(window.location.pathname).toBe("/"));
    expect(await screen.findByRole("grid")).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Names and devices" })).toBeNull();
    expect(server.requests().filter((request) => request.includes("/api/admin/"))).toEqual([]);
  });

  test("the back link returns to the calendar, keeping the query", async () => {
    window.history.replaceState(null, "", "/admin?date=2030-03-04&view=month");
    await renderPage();

    await userEvent.click(screen.getByRole("link", { name: "Back to calendar" }));

    expect(window.location.pathname).toBe("/");
    expect(window.location.search).toBe("?date=2030-03-04&view=month");
    expect(await screen.findByRole("grid")).toBeInTheDocument();
  });

  test("the header shows the device's name, no Admin link and no theme toggle, in the chosen theme", async () => {
    document.documentElement.setAttribute("data-theme", "dark");

    await renderPage();

    expect(screen.getByRole("banner")).toHaveTextContent("This devicealice");
    expect(screen.getByRole("button", { name: /^This device\s*alice, settings$/ })).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Admin" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Dark mode" })).toBeNull();
    expect(screen.queryByRole("switch", { name: "Dark" })).toBeNull();
    expect(document.documentElement).toHaveAttribute("data-theme", "dark");
  });
});

describe("names and devices", () => {
  test("lists the names in the order added, with their devices and when each was last seen", async () => {
    await addDeviceTo(2, "Kitchen tablet");

    await renderPage();

    const names = screen.getAllByRole("group").map((group) => group.getAttribute("aria-label"));
    expect(names).toEqual(["alice", "bob", "carol"]);
    expect(row("bob")).toHaveTextContent("1 device");
    expect(row("carol")).toHaveTextContent("No devices");
    expect(devicesOf("bob")).toHaveTextContent("Kitchen tabletLast seen: Never");
    expect(devicesOf("alice")).toHaveTextContent("This browserLast seen: Just now");
    expect(screen.getByRole("button", { name: "Remove Kitchen tablet" })).toBeInTheDocument();
  });

  test("the admin's own row is tagged You and offers no way to lock themself out", async () => {
    await renderPage();

    expect(row("alice")).toHaveTextContent("You");
    expect(row("alice")).toHaveTextContent("Another admin sets your access.");
    expect(within(row("alice")).queryByRole("button", { name: /Disable/ })).toBeNull();
    expect(adminSwitch("alice")).toBeDisabled();
    expect(adminSwitch("alice")).toBeChecked();
    expect(row("bob")).not.toHaveTextContent("You");
    expect(adminSwitch("bob")).toBeEnabled();
    expect(within(row("bob")).getByRole("button", { name: "Disable bob" })).toBeInTheDocument();
  });

  test("a disabled name is tagged Disabled, its devices Blocked, and it can be enabled", async () => {
    await addDeviceTo(2, "Kitchen tablet");
    server.setDisabled("bob", true);

    await renderPage();

    expect(row("bob")).toHaveTextContent("Disabled");
    expect(devicesOf("bob")).toHaveTextContent("Blocked");
    expect(devicesOf("alice")).not.toHaveTextContent("Blocked");
    expect(within(row("bob")).queryByRole("button", { name: /Disable/ })).toBeNull();
    await press("Enable bob");
    await waitFor(() => expect(row("bob")).not.toHaveTextContent("Disabled"));
    expect(devicesOf("bob")).not.toHaveTextContent("Blocked");
  });
});

describe("admin log", () => {
  test("says so while no admin action was taken", async () => {
    await renderPage();

    expect(logPanel()).toHaveTextContent(EMPTY_LOG);
    expect(logLines()).toEqual([]);
  });

  test("lists every kind of action newest first, under the actor", async () => {
    await renderPage();

    await addNameNamed("jdoe");
    await screen.findByRole("group", { name: "jdoe" });
    await userEvent.click(adminSwitch("bob"));
    await waitFor(() => expect(adminSwitch("bob")).toBeChecked());
    await userEvent.click(adminSwitch("bob"));
    await waitFor(() => expect(adminSwitch("bob")).not.toBeChecked());
    await press("Disable bob");
    await press("Disable name");
    await userEvent.click(await screen.findByRole("button", { name: "Enable bob" }));
    await screen.findByRole("button", { name: "Disable bob" });
    await fillRegister(server.addWaitingDevice(), "Kitchen tablet", "bob");
    await userEvent.click(await screen.findByRole("button", { name: "Remove Kitchen tablet" }));
    await press("Remove device");

    await waitFor(() => expect(logLines()).toHaveLength(7));
    expect(logLines()).toEqual([
      "alice removed the device Kitchen tablet",
      "alice registered Kitchen tablet to bob",
      "alice enabled bob",
      "alice disabled bob",
      "alice took admin from bob",
      "alice gave admin to bob",
      "alice added the name jdoe",
    ]);
  });
});

describe("registering a device", () => {
  test("closes the dialog, lists the device under the name and says what was registered", async () => {
    await renderPage();

    await fillRegister(server.addWaitingDevice(), "Kitchen tablet", "bob");

    expect(await screen.findByText("Kitchen tablet is registered to bob.")).toHaveAttribute("role", "status");
    expect(screen.queryByRole("dialog")).toBeNull();
    await waitFor(() => expect(devicesOf("bob")).toHaveTextContent("Kitchen tablet"));
    expect(screen.getByRole("button", { name: "Register a device" })).toHaveFocus();
  });

  test("accepts a code typed in lower case with the hyphen", async () => {
    await renderPage();
    const code = server.addWaitingDevice().toLowerCase();

    await fillRegister(`${code.slice(0, 3)}-${code.slice(3)}`, "Kitchen tablet", "bob");

    expect(await screen.findByText("Kitchen tablet is registered to bob.")).toBeInTheDocument();
  });

  test.each([
    ["an empty code", "", "Kitchen tablet", "bob", NO_SUCH_CODE],
    ["an empty label", "K7M4QX", "", "bob", "Name the device, so you can find it later."],
    ["no name picked", "K7M4QX", "Kitchen tablet", undefined, "Pick who the device is registered to."],
  ])("%s is refused in the page, without a request", async (_case, code, label, name, text) => {
    await renderPage();

    const dialog = await fillRegister(code, label, name);

    expect(within(dialog).getByRole("alert")).toHaveTextContent(text);
    expect(server.requests()).not.toContain("POST /api/admin/devices");
  });

  test("an overlong code is cut to what the server takes and is reported as unknown", async () => {
    await renderPage();

    const dialog = await fillRegister("A".repeat(20), "Kitchen tablet", "bob");

    expect(await within(dialog).findByRole("alert")).toHaveTextContent(NO_SUCH_CODE);
  });

  test("a code no device is showing registers nothing and says so", async () => {
    await renderPage();

    const dialog = await fillRegister("AAAAAA", "Kitchen tablet", "bob");

    expect(await within(dialog).findByRole("alert")).toHaveTextContent(NO_SUCH_CODE);
    expect(server.overview().names[1].devices).toEqual([]);
  });

  test("after ten wrong codes it says how many minutes are left, rounded up", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date(2030, 2, 4, 12, 0));
    for (let attempt = 0; attempt < 10; attempt += 1) {
      await expect(registerDevice({ code: "AAAAAA", label: "Kitchen tablet", nameId: 2 })).rejects.toThrow();
    }
    vi.setSystemTime(new Date(2030, 2, 4, 12, 3, 30));
    await renderPage();

    const dialog = await fillRegister("AAAAAA", "Kitchen tablet", "bob");

    expect(await within(dialog).findByRole("alert")).toHaveTextContent("Too many tries. Try again in 7 minutes.");
  });

  test.each([
    [429 as const, "Too many requests. Try again shortly."],
    ["network" as const, "Couldn't register the device. Check your connection and try again."],
  ])("a request that fails with %s keeps the dialog open and says so", async (failure, text) => {
    await renderPage();
    const code = server.addWaitingDevice();
    server.failNext(failure);

    const dialog = await fillRegister(code, "Kitchen tablet", "bob");

    expect(await within(dialog).findByRole("alert")).toHaveTextContent(text);
  });

  test("offers only enabled names, and Cancel closes the dialog", async () => {
    server.setDisabled("carol", true);
    await renderPage();

    const dialog = await openRegister();

    const offered = within(dialog).getAllByRole("radio").map((radio) => radio.textContent);
    expect(offered).toEqual(["alice", "bob"]);
    await userEvent.click(within(dialog).getByRole("button", { name: "Cancel" }));
    expect(screen.queryByRole("dialog")).toBeNull();
  });
});

describe("adding a name", () => {
  test("lists it with no devices and lets a device be registered to it", async () => {
    await renderPage();

    await addNameNamed("  jdoe  ");

    expect(await screen.findByRole("group", { name: "jdoe" })).toHaveTextContent("No devices");
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(adminSwitch("jdoe")).not.toBeChecked();
    const dialog = await openRegister();
    expect(within(dialog).getByRole("radio", { name: "jdoe" })).toBeInTheDocument();
  });

  test("can give the new name the admin right", async () => {
    await renderPage();
    await press("Add new name");
    const dialog = dialogNamed("Add new name");

    await userEvent.type(within(dialog).getByLabelText("Name"), "jdoe");
    await userEvent.click(within(dialog).getByRole("switch", { name: "Admin" }));
    await userEvent.click(within(dialog).getByRole("button", { name: "Add name" }));

    await screen.findByRole("group", { name: "jdoe" });
    expect(adminSwitch("jdoe")).toBeChecked();
  });

  test.each([
    ["   ", "Type a name."],
    ["Alice", "That name already exists."],
  ])("the name %j is refused with %j", async (name, text) => {
    await renderPage();

    const dialog = await addNameNamed(name);

    expect(await within(dialog).findByRole("alert")).toHaveTextContent(text);
    expect(server.overview().names).toHaveLength(3);
  });
});

describe("disabling and removing", () => {
  test("asks before disabling a name, naming how many devices get blocked", async () => {
    await addDeviceTo(2, "Kitchen tablet");
    await addDeviceTo(2, "Old laptop");
    await renderPage();

    await press("Disable bob");

    const dialog = dialogNamed("Disable bob?");
    expect(dialog).toHaveTextContent("2 devices under this name will be blocked straight away. You can enable the name again later.");
    await userEvent.click(within(dialog).getByRole("button", { name: "Cancel" }));
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(row("bob")).not.toHaveTextContent("Disabled");
    await press("Disable bob");
    await press("Disable name");
    await waitFor(() => expect(row("bob")).toHaveTextContent("Disabled"));
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  test("says what disabling a name without devices means", async () => {
    await renderPage();

    await press("Disable carol");

    expect(dialogNamed("Disable carol?")).toHaveTextContent(
      "This name has no devices. No new device can be registered to it until you enable it again.",
    );
  });

  test("asks before removing another name's device, and removes it", async () => {
    await addDeviceTo(2, "Old laptop");
    await renderPage();

    await press("Remove Old laptop");

    const dialog = dialogNamed("Remove Old laptop?");
    expect(dialog).toHaveTextContent("It goes back to the security code screen and has to be registered again.");
    expect(dialog).not.toHaveTextContent("another admin");
    await userEvent.click(within(dialog).getByRole("button", { name: "Remove device" }));
    await waitFor(() => expect(screen.queryByRole("button", { name: "Remove Old laptop" })).toBeNull());
  });

  test("warns that another admin is needed when the device is under the admin's own name", async () => {
    await renderPage();

    await press("Remove This browser");

    expect(dialogNamed("Remove This browser?")).toHaveTextContent(
      "If you are using it now, you will need another admin to register it.",
    );
  });

  test("keeps the question open with a message when the change fails", async () => {
    await renderPage();
    await press("Disable bob");
    server.failNext(500);

    await press("Disable name");

    expect(await within(dialogNamed("Disable bob?")).findByRole("alert")).toHaveTextContent(
      "Couldn't disable bob. Check your connection and try again.",
    );
  });
});

describe("the admin switch", () => {
  test("gives and takes the right", async () => {
    await renderPage();

    await userEvent.click(adminSwitch("bob"));

    await waitFor(() => expect(adminSwitch("bob")).toBeChecked());
    expect(server.overview().names[1].isAdmin).toBe(true);
    await userEvent.click(adminSwitch("bob"));
    await waitFor(() => expect(adminSwitch("bob")).not.toBeChecked());
    expect(server.overview().names[1].isAdmin).toBe(false);
  });

  test("a failed change leaves the switch as it was and says so", async () => {
    await renderPage();
    server.failNext("network");

    await userEvent.click(adminSwitch("bob"));

    expect(await screen.findByRole("alert")).toHaveTextContent("Couldn't change bob. Check your connection and try again.");
    expect(adminSwitch("bob")).not.toBeChecked();
  });
});

describe("reading the page", () => {
  test("offers to read again when the server cannot be reached", async () => {
    server.failNext("network");
    render(<CalendarApp />, { wrapper: TestSession });

    await userEvent.click(await screen.findByRole("button", { name: "Retry" }));

    expect(await screen.findByRole("heading", { name: "Names and devices" })).toBeInTheDocument();
  });
});

describe("badge colours", () => {
  test("a name added on the page gets the next free stored colour", async () => {
    render(
      <SessionProvider>
        <CalendarApp />
      </SessionProvider>,
    );
    await screen.findByRole("heading", { name: "Names and devices" });

    await addNameNamed("jdoe");

    // The server gives the fourth name its fourth colour; an unlisted "jdoe" would be neutral.
    const added = await screen.findByRole("group", { name: "jdoe" });
    await waitFor(() => expect(within(added).getByRole("img")).toHaveClass("person-lime"));
  });
});
