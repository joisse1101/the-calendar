import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { StrictMode } from "react";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { getAdminOverview, listEvents } from "../api/client";
import { createMockServer, type MockServer } from "../api/mockServer";
import { CalendarApp } from "../editing/CalendarApp";
import { useNames, useSession, type RegisteredState } from "./SessionContext";
import { POLL_MS, SessionProvider, WELCOME_MS } from "./SessionProvider";

const RANGE = { from: "2030-03-01T00:00:00.000Z", to: "2030-03-31T00:00:00.000Z" };
const SESSION = "POST /api/device/session";
const UNREGISTERED = "This device isn't registered";
const BLOCKED = "This device can't be used";
const OFFLINE = "Can't reach the server. What you see may be out of date.";

let server: MockServer;

beforeEach(() => {
  vi.useFakeTimers();
  server = createMockServer([
    {
      title: "Standup",
      start: new Date(2030, 2, 4, 9).toISOString(),
      end: new Date(2030, 2, 4, 10).toISOString(),
    },
  ]);
  vi.stubGlobal("fetch", server.fetch);
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

/** Lets `ms` of fake time pass, with the requests and renders it starts. */
async function wait(ms = 0) {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(ms);
  });
}

async function renderGate() {
  render(
    <StrictMode>
      <SessionProvider>
        <CalendarApp initialDate={new Date(2030, 2, 4)} initialView="day" />
      </SessionProvider>
    </StrictMode>,
  );
  await wait();
}

/** The calendar reads the server again, as it does on a reload or a change of range. */
async function makeRequest() {
  await act(async () => {
    window.dispatchEvent(new Event("online"));
    await vi.advanceTimersByTimeAsync(0);
  });
}

const sessionRequests = () => server.requests().filter((request) => request === SESSION).length;
const heading = (name: string) => screen.queryByRole("heading", { level: 1, name });
const calendar = () => screen.queryByRole("button", { name: "Add event" });

describe("the five cases of device-states", () => {
  test.each(["/", "/changes", "/admin"])("a new device at %s sees only the code screen", async (path) => {
    window.history.replaceState(null, "", path);
    server.forgetThisDevice();

    await renderGate();

    expect(heading(UNREGISTERED)).toBeInTheDocument();
    expect(screen.getByText("Give this code to your calendar admin.")).toBeInTheDocument();
    expect(screen.getByText("K7M-4QX")).toHaveAttribute("aria-hidden", "true");
    expect(screen.getByText("Security code K 7 M, 4 Q X")).toBeInTheDocument();
    expect(screen.getByRole("status")).toHaveTextContent("Waiting for the admin");
    expect(screen.getByText(/The code is replaced every 10 minutes\./)).toBeInTheDocument();
    expect(screen.queryByText("New code")).toBeNull();
    expect(screen.queryByRole("button")).toBeNull();
    expect(screen.queryByRole("navigation")).toBeNull();
    await wait(3 * POLL_MS);
    expect(server.requests().every((request) => request === SESSION)).toBe(true);
    expect(window.location.pathname).toBe(path);
  });

  test("an expired code is replaced without a reload and noted as new", async () => {
    server.forgetThisDevice();
    await renderGate();

    await wait(10 * 60_000);

    expect(screen.getByText("R2D-9WF")).toBeInTheDocument();
    expect(screen.queryByText("K7M-4QX")).toBeNull();
    expect(screen.getByText("New code")).toBeInTheDocument();
    await wait(POLL_MS);
    expect(screen.getByText("New code")).toBeInTheDocument();
  });

  test("once registered it says as whom, then opens the calendar", async () => {
    server.forgetThisDevice();
    await renderGate();

    server.registerThisDevice("carol");
    await wait(POLL_MS);

    expect(screen.getByRole("status")).toHaveTextContent("Registered as carol. Opening the calendar.");
    expect(calendar()).toBeNull();
    await wait(WELCOME_MS);
    expect(calendar()).toBeInTheDocument();
    expect(screen.getByText("Standup")).toBeInTheDocument();
  });

  test("a disabled name blocks the open calendar on its next request, and enabling brings it back", async () => {
    await renderGate();
    expect(calendar()).toBeInTheDocument();

    server.setDisabled("alice", true);
    await makeRequest();

    expect(heading(BLOCKED)).toBeInTheDocument();
    expect(
      screen.getByText("The name on this device has been disabled. Ask your calendar admin to turn it back on."),
    ).toBeInTheDocument();
    expect(calendar()).toBeNull();
    expect(screen.queryByText("Standup")).toBeNull();

    server.setDisabled("alice", false);
    await wait(POLL_MS);
    expect(calendar()).toBeInTheDocument();
    expect(screen.queryByText(/Registered as/)).toBeNull();
  });

  test("a removed device shows the code screen with a new code on its next request", async () => {
    await renderGate();

    server.forgetThisDevice();
    await makeRequest();

    expect(heading(UNREGISTERED)).toBeInTheDocument();
    expect(screen.getByText("K7M-4QX")).toBeInTheDocument();
    expect(screen.queryByText("New code")).toBeNull();
    expect(calendar()).toBeNull();
  });
});

describe("asking for the state", () => {
  test("asks once on load in strict mode, and not again while registered", async () => {
    await renderGate();

    await wait(20 * POLL_MS);

    expect(sessionRequests()).toBe(1);
  });

  test("asks every five seconds while blocked", async () => {
    server.setDisabled("alice", true);
    await renderGate();

    await wait(3 * POLL_MS);

    expect(sessionRequests()).toBe(4);
    expect(server.requestCount()).toBe(4);
  });

  test("refusals that arrive together lead to one request and one more after it", async () => {
    await renderGate();
    server.setDisabled("alice", true);

    await act(async () => {
      await Promise.allSettled([listEvents(RANGE), listEvents(RANGE), listEvents(RANGE)]);
      await vi.advanceTimersByTimeAsync(0);
    });

    // The load, one for the first refusal and one for the two that came while it was waiting.
    expect(sessionRequests()).toBe(3);
    expect(heading(BLOCKED)).toBeInTheDocument();
  });

  test("refusals arriving while a request is waiting ask once more after it", async () => {
    function Refresher() {
      const { refresh } = useSession();
      return <button onClick={refresh}>Refresh</button>;
    }
    render(
      <SessionProvider>
        <Refresher />
      </SessionProvider>,
    );
    await wait();
    const release = server.stallNext();
    fireEvent.click(screen.getByRole("button", { name: "Refresh" }));
    server.setAdmin("alice", false);

    await act(async () => {
      await Promise.allSettled([getAdminOverview(), getAdminOverview(), getAdminOverview()]);
    });
    release();
    await wait();

    // The load, the request that was waiting and one more for the three refusals.
    expect(sessionRequests()).toBe(3);
  });

  test("a refresh asked for while a request is waiting asks once more after it", async () => {
    function Refresher() {
      const { refresh } = useSession();
      return <button onClick={refresh}>Refresh</button>;
    }
    render(
      <SessionProvider>
        <Refresher />
      </SessionProvider>,
    );
    await wait();
    const release = server.stallNext();

    fireEvent.click(screen.getByRole("button", { name: "Refresh" }));
    fireEvent.click(screen.getByRole("button", { name: "Refresh" }));
    fireEvent.click(screen.getByRole("button", { name: "Refresh" }));
    release();
    await wait();

    // The load, the request that was waiting and one more for what was asked meanwhile.
    expect(sessionRequests()).toBe(3);
  });

  test("update replaces the names and colour, and keeps the same function", async () => {
    const updates: Array<(state: RegisteredState) => void> = [];
    function Shown() {
      const { update, name, names } = useSession();
      updates.push(update);
      const bob = names.find((entry) => entry.id === 2);
      return (
        <>
          <p>{`${name} ${names[0].colour} ${bob?.name}`}</p>
          <button onClick={() => update(registered)}>Update</button>
        </>
      );
    }
    const registered: RegisteredState = {
      status: "registered",
      nameId: 1,
      name: "Alicia",
      isAdmin: true,
      names: [
        { id: 1, name: "Alicia", isDisabled: false, colour: "slate" },
        { id: 2, name: "bob", isDisabled: false, colour: "purple" },
      ],
    };
    render(
      <SessionProvider>
        <Shown />
      </SessionProvider>,
    );
    await wait();
    expect(screen.getByText("alice blue bob")).toBeInTheDocument();
    const requestsBefore = server.requestCount();

    fireEvent.click(screen.getByRole("button", { name: "Update" }));
    await wait();

    expect(screen.getByText("Alicia slate bob")).toBeInTheDocument();
    expect(screen.queryByText(/Registered as/)).not.toBeInTheDocument();
    expect(server.requestCount()).toBe(requestsBefore);
    expect(new Set(updates).size).toBe(1);
  });

  test("offers this name's id, every name with its disabled flag and the names as text", async () => {
    function Shown() {
      const { nameId, names } = useSession();
      return <p>{JSON.stringify({ nameId, names, badgeNames: useNames() })}</p>;
    }
    server.registerThisDevice("bob");
    server.setDisabled("carol", true);

    render(
      <SessionProvider>
        <Shown />
      </SessionProvider>,
    );
    await wait();

    expect(JSON.parse(screen.getByText(/nameId/).textContent ?? "")).toEqual({
      nameId: 2,
      names: [
        { id: 1, name: "alice", isDisabled: false, colour: "blue" },
        { id: 2, name: "bob", isDisabled: false, colour: "purple" },
        { id: 3, name: "carol", isDisabled: true, colour: "coral" },
      ],
      badgeNames: ["alice", "bob", "carol"],
    });
  });

  test("shows only the wordmark while the first answer is on its way", async () => {
    server.stallNext();

    await renderGate();

    expect(screen.getByRole("main")).toHaveTextContent(/^The Calendar$/);
  });

  test("offers Retry when the server cannot be reached, without asking by itself", async () => {
    server.failNext("network");
    await renderGate();
    expect(screen.getByRole("alert")).toHaveTextContent(OFFLINE);
    await wait(3 * POLL_MS);
    expect(sessionRequests()).toBe(1);

    fireEvent.click(within(screen.getByRole("alert")).getByRole("button", { name: "Retry" }));
    await wait();

    expect(calendar()).toBeInTheDocument();
  });

  test("says to try again shortly when the first request is rate limited", async () => {
    server.rateLimitNext();

    await renderGate();

    expect(screen.getByRole("alert")).toHaveTextContent("Too many requests. Try again shortly.");
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    await wait();
    expect(calendar()).toBeInTheDocument();
  });

  test("keeps the code on screen when a later request fails", async () => {
    server.forgetThisDevice();
    await renderGate();

    server.failNext("network");
    await wait(POLL_MS);

    expect(screen.getByText("K7M-4QX")).toBeInTheDocument();
  });
});
