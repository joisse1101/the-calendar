import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  addName,
  createEvent,
  deleteEvent,
  getAdminOverview,
  getEvent,
  listChangeLog,
  listEvents,
  onDeviceRefused,
  registerDevice,
  removeDevice,
  requestDeviceSession,
  updateEvent,
  updateName,
  updateOwnProfile,
} from "./client";
import { ApiError } from "./errors";
import { createMockServer, type MockServer } from "./mockServer";

const RANGE = { from: "2030-03-01T00:00:00.000Z", to: "2030-05-31T23:59:59.000Z" };
const fields = {
  title: "Dentist",
  start: "2030-05-02T14:00:00.000Z",
  end: "2030-05-02T15:00:00.000Z",
  allDay: false,
  timeZone: "UTC",
  people: [],
  repeat: null,
};

let server: MockServer;

beforeEach(() => {
  server = createMockServer();
  vi.stubGlobal("fetch", server.fetch);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

async function caught(promise: Promise<unknown>): Promise<ApiError> {
  try {
    await promise;
  } catch (error: unknown) {
    if (error instanceof ApiError) {
      return error;
    }
    throw error;
  }
  throw new Error("expected the promise to reject");
}

describe("api client", () => {
  it("returns the events on 200", async () => {
    server.seed(fields);

    const events = await listEvents(RANGE);

    expect(events).toHaveLength(1);
    expect(events[0].title).toBe("Dentist");
  });

  it("creates, updates and deletes through the same client", async () => {
    const created = await createEvent(fields);
    const updated = await updateEvent(created.id, { ...fields, title: "Dentist 2", version: created.version });
    await deleteEvent(created.id, updated.version);

    expect(updated.version).toBe(2);
    expect(server.events()).toEqual([]);
  });

  it("throws an ApiError with status 409 and the current event on a stale version", async () => {
    const event = server.seed(fields);

    const error = await caught(updateEvent(event.id, { ...fields, version: 9 }));

    expect(error.status).toBe(409);
    expect(error.code).toBe("version_conflict");
    expect(error.current?.version).toBe(1);
  });

  it("reads one occurrence of a series and deletes it alone", async () => {
    const repeat = { freq: "week" as const, every: 1, days: [3], monthBy: "date" as const, ends: "never" as const };
    const created = await createEvent({ ...fields, repeat });
    const target = { scope: "one" as const, occurrenceDate: "2030-05-09" };

    const occurrence = await getEvent(created.id, target.occurrenceDate);
    await deleteEvent(created.id, created.version, target);

    expect(occurrence).toMatchObject({ start: "2030-05-09T14:00:00.000Z", occurrenceDate: "2030-05-09" });
    expect((await caught(getEvent(created.id, target.occurrenceDate))).status).toBe(404);
    expect((await getEvent(created.id)).version).toBe(2);
  });

  it("throws an ApiError with status 429 when rate limited", async () => {
    server.rateLimitNext();

    const error = await caught(listEvents(RANGE));

    expect(error.status).toBe(429);
    expect(error.isRateLimited).toBe(true);
  });

  it("throws an ApiError with status 0 on a network failure", async () => {
    server.failNext("network");

    const error = await caught(listEvents(RANGE));

    expect(error.status).toBe(0);
    expect(error.code).toBe("network");
    expect(error.isNetworkFailure).toBe(true);
  });

  it("throws an ApiError with status 500 for a server error", async () => {
    server.failNext(500);

    const error = await caught(listEvents(RANGE));

    expect(error.status).toBe(500);
    expect(error.code).toBe("internal");
  });

  it("listChangeLog returns entries newest first and passes the limit", async () => {
    await createEvent(fields);
    await createEvent({ ...fields, title: "Later" });

    const entries = await listChangeLog(1);

    expect(entries).toHaveLength(1);
    expect(entries[0]).toMatchObject({ action: "added", eventTitle: "Later" });
    expect(await listChangeLog()).toHaveLength(2);
  });

  it("listChangeLog throws an ApiError on failure", async () => {
    server.failNext(500);

    await expect(listChangeLog()).rejects.toBeInstanceOf(ApiError);
  });
});

describe("api client device session", () => {
  it("returns each state", async () => {
    expect(await requestDeviceSession()).toMatchObject({ status: "registered", name: "alice", isAdmin: true });
    server.setDisabled("alice", true);
    expect(await requestDeviceSession()).toEqual({ status: "blocked" });
    server.forgetThisDevice();
    expect(await requestDeviceSession()).toMatchObject({ status: "pending", code: "K7M4QX" });
  });

  it("declares JSON on every write, with or without a body, and sends no editor", async () => {
    const fetchStub = vi.fn(server.fetch);
    vi.stubGlobal("fetch", fetchStub);
    await requestDeviceSession();
    const created = await createEvent(fields);
    await updateEvent(created.id, { ...fields, version: 1 });
    await deleteEvent(created.id, 2);
    await removeDevice(1);

    for (const [, init] of fetchStub.mock.calls) {
      expect(new Headers(init?.headers).get("Content-Type")).toBe("application/json");
      expect(String(init?.body ?? "")).not.toContain("editor");
    }
    expect(fetchStub.mock.calls[0][1]?.body).toBeUndefined();
  });

  it.each([
    ["device_unregistered", 401, () => server.forgetThisDevice()],
    ["device_blocked", 403, () => server.setDisabled("alice", true)],
  ] as const)("reports %s to the listeners until they stop", async (code, status, arrange) => {
    const listener = vi.fn();
    const stop = onDeviceRefused(listener);
    arrange();

    const error = await caught(listEvents(RANGE));

    expect([error.status, error.code]).toEqual([status, code]);
    expect(listener).toHaveBeenCalledTimes(1);
    stop();
    await caught(listEvents(RANGE));
    expect(listener).toHaveBeenCalledTimes(1);
  });

  it("reports admin_required, and not a rate limit", async () => {
    const listener = vi.fn();
    const stop = onDeviceRefused(listener);
    server.rateLimitNext();
    expect((await caught(listEvents(RANGE))).code).toBe("rate_limited");
    expect(listener).not.toHaveBeenCalled();
    server.registerThisDevice("bob");

    expect((await caught(getAdminOverview())).code).toBe("admin_required");

    expect(listener).toHaveBeenCalledTimes(1);
    stop();
  });

  it("carries the code of each admin refusal, and Retry-After on the wrong-code limit", async () => {
    const bob = (await getAdminOverview()).names[1];
    const wrong = { code: "AAAAAA", label: "Kitchen tablet", nameId: bob.id };

    expect((await caught(addName({ name: "BOB", isAdmin: false }))).code).toBe("name_taken");
    expect((await caught(updateName(1, { isDisabled: true }))).code).toBe("own_name");
    for (let i = 0; i < 10; i += 1) expect((await caught(registerDevice(wrong))).code).toBe("code_invalid");
    const blocked = await caught(registerDevice(wrong));
    expect(blocked.code).toBe("code_attempts");
    expect(blocked.retryAfter).toBeGreaterThan(590);
    expect((await caught(removeDevice(99))).code).toBe("not_found");
  });

  it("registers a waiting device and lists it under its name", async () => {
    const code = server.addWaitingDevice();
    const added = await addName({ name: "jdoe", isAdmin: false });

    const device = await registerDevice({ code, label: "Kitchen tablet", nameId: added.id });

    const overview = await getAdminOverview();
    expect(overview.names.find((n) => n.id === added.id)?.devices).toEqual([device]);
  });
});

describe("api client own profile", () => {
  it("renames, sets a colour and returns the registered state", async () => {
    const state = await updateOwnProfile({ name: "Alicia", colour: "slate" });

    expect(state.status).toBe("registered");
    expect(state.name).toBe("Alicia");
    expect(state.names[0]).toEqual({ id: 1, name: "Alicia", isDisabled: false, colour: "slate" });
  });

  it("keeps takenColours on a colour_taken error and gives name_taken its code", async () => {
    const taken = await caught(updateOwnProfile({ colour: "purple" }));
    expect([taken.status, taken.code, taken.takenColours]).toEqual([409, "colour_taken", ["purple", "coral"]]);

    const name = await caught(updateOwnProfile({ name: "bob" }));
    expect([name.status, name.code, name.takenColours]).toEqual([409, "name_taken", undefined]);
  });

  it("throws when the device is not registered, and on a bad request", async () => {
    expect((await caught(updateOwnProfile({}))).code).toBe("bad_request");
    server.forgetThisDevice();
    expect((await caught(updateOwnProfile({ name: "x" }))).code).toBe("device_unregistered");
  });
});
