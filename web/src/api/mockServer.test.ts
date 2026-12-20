import { afterEach, describe, expect, it, vi } from "vitest";
import { createMockServer, type MockServer } from "./mockServer";

const JSON_HEADERS = { "Content-Type": "application/json" };
const RANGE = "from=2030-03-01T00:00:00.000Z&to=2030-03-31T23:59:59.000Z";

const standup = {
  title: "Standup",
  start: "2030-03-04T09:00:00.000Z",
  end: "2030-03-04T09:15:00.000Z",
  timeZone: "UTC",
};

function put(version: number): RequestInit {
  return {
    method: "PUT",
    headers: JSON_HEADERS,
    body: JSON.stringify({ ...standup, title: "Renamed", allDay: false, people: [], repeat: null, version }),
  };
}

describe("mock server", () => {
  it("answers 409 with the current event when the version is stale", async () => {
    const server = createMockServer();
    const event = server.seed(standup);
    await server.fetch(`/api/events/${event.id}`, put(1));

    const stale = await server.fetch(`/api/events/${event.id}`, put(1));

    expect(stale.status).toBe(409);
    const body = await stale.json();
    expect(body.error.code).toBe("version_conflict");
    expect(body.current.version).toBe(2);
    expect(server.events()[0].title).toBe("Renamed");
  });

  it("reads one event by id and answers 404 for a missing one", async () => {
    const server = createMockServer();
    const event = server.seed(standup);

    const found = await server.fetch(`/api/events/${event.id}`);
    const missing = await server.fetch("/api/events/99");

    expect(found.status).toBe(200);
    expect(await found.json()).toMatchObject({ id: event.id, title: "Standup" });
    expect(missing.status).toBe(404);
  });

  it("stores a created event at version 1 and lists it in range", async () => {
    const server = createMockServer();
    const created = await server.fetch("/api/events", {
      method: "POST",
      headers: JSON_HEADERS,
      body: JSON.stringify({ ...standup, allDay: false, people: [], repeat: null, editor: "bob" }), // ignored
    });

    expect(created.status).toBe(201);
    const listed = await (await server.fetch(`/api/events?${RANGE}`)).json();
    expect(listed.events).toHaveLength(1);
    expect(listed.events[0].version).toBe(1);
    expect(server.writes()).toEqual([{ action: "added", eventId: 1, editor: "alice" }]);
  });

  it("deletes with the current version and rejects a stale one with 409", async () => {
    const server = createMockServer([standup]);
    const del = (version: number): RequestInit => ({
      method: "DELETE",
      headers: JSON_HEADERS,
      body: JSON.stringify({ version }),
    });

    expect((await server.fetch("/api/events/1", del(5))).status).toBe(409);
    expect(server.events()).toHaveLength(1);
    expect((await server.fetch("/api/events/1", del(1))).status).toBe(204);
    expect(server.events()).toHaveLength(0);
  });

  it("answers the forced status once, then recovers", async () => {
    const server = createMockServer();
    server.failNext(503);

    expect((await server.fetch(`/api/events?${RANGE}`)).status).toBe(503);
    expect((await server.fetch(`/api/events?${RANGE}`)).status).toBe(200);
  });

  it("answers 429 once after rateLimitNext", async () => {
    const server = createMockServer();
    server.rateLimitNext();

    expect((await server.fetch(`/api/events?${RANGE}`)).status).toBe(429);
  });

  it("rejects like a network failure after failNext('network')", async () => {
    const server = createMockServer();
    server.failNext("network");

    await expect(server.fetch(`/api/events?${RANGE}`)).rejects.toThrow(TypeError);
  });

  it("holds a stalled request until released", async () => {
    const server = createMockServer();
    const release = server.stallNext();
    let settled = false;

    const pending = server.fetch(`/api/events?${RANGE}`).then((response) => {
      settled = true;
      return response;
    });
    await Promise.resolve();
    expect(settled).toBe(false);

    release();
    expect((await pending).status).toBe(200);
  });

  it("logs each write with the title at write time, newest first, and honours limit", async () => {
    const server = createMockServer();
    const created = await server.fetch("/api/events", {
      method: "POST",
      headers: JSON_HEADERS,
      body: JSON.stringify({ ...standup, allDay: false, people: [], repeat: null }),
    });
    const event = (await created.json()) as { id: number };
    await server.fetch(`/api/events/${event.id}`, put(1));
    await server.fetchAs("bob")(`/api/events/${event.id}`, {
      method: "DELETE",
      headers: JSON_HEADERS,
      body: JSON.stringify({ version: 2 }),
    });

    const all = (await (await server.fetch("/api/change-log")).json()) as {
      entries: Array<{ editor: string; action: string; eventTitle: string; eventId: number }>;
    };
    expect(all.entries.map((e) => [e.editor, e.action, e.eventTitle])).toEqual([
      ["bob", "removed", "Renamed"],
      ["alice", "edited", "Renamed"],
      ["alice", "added", "Standup"],
    ]);
    const limited = (await (await server.fetch("/api/change-log?limit=1")).json()) as { entries: unknown[] };
    expect(limited.entries).toHaveLength(1);
    expect((await server.fetch("/api/change-log?limit=0")).status).toBe(400);
    expect(server.changeLog()).toHaveLength(3);
  });
});

describe("mock server ends", () => {
  it.each([
    ["holds its start", "2030-03-04T00:00:00.000Z", 1],
    ["begins after its start", "2030-03-04T09:00:00.001Z", 0],
  ])("treats an event without an end as its start when the range %s", async (_case, from, count) => {
    const server = createMockServer([{ ...standup, end: null }]);

    const response = await server.fetch(`/api/events?from=${from}&to=2030-03-31T23:59:59.000Z`);

    expect((await response.json()).events).toHaveLength(count);
  });

  it("answers 400 for a timed end at the start and stores nothing", async () => {
    const server = createMockServer();

    const response = await server.fetch("/api/events", {
      method: "POST",
      headers: JSON_HEADERS,
      body: JSON.stringify({ ...standup, end: standup.start, allDay: false, people: [], repeat: null }),
    });

    expect(response.status).toBe(400);
    expect(server.events()).toEqual([]);
  });
});

describe("mock server people", () => {
  const post = (server: MockServer, people: number[]) =>
    server.fetch("/api/events", send("POST", { ...standup, repeat: null, people }));
  const edit = (server: MockServer, people: number[], version = 1) =>
    server.fetch("/api/events/1", send("PUT", { ...standup, repeat: null, people, version }));

  it("seeds an event for Everyone unless people are given", () => {
    const server = createMockServer([standup, { ...standup, people: [2] }]);

    expect(server.events().map((event) => event.people)).toEqual([[], [2]]);
  });

  it("stores ids sorted and once, and every enabled name as Everyone", async () => {
    const server = createMockServer();

    await post(server, [2, 1, 2]);
    await post(server, [3, 2, 1]);

    expect(server.events().map((event) => event.people)).toEqual([[1, 2], []]);
  });

  it.each([
    ["an unknown id", [9]],
    ["a disabled name", [2]],
  ])("answers 400 naming people for %s and stores nothing", async (_case, people) => {
    const server = createMockServer();
    server.setDisabled("bob", true);

    const response = await post(server, people);

    expect(response.status).toBe(400);
    expect((await response.json()).error.message).toMatch(/^people: /);
    expect(server.events()).toEqual([]);
  });

  it("keeps a disabled name the event already has", async () => {
    const server = createMockServer([{ ...standup, people: [2] }]);
    server.setDisabled("bob", true);

    expect((await edit(server, [2])).status).toBe(200);
    expect(server.events()[0].people).toEqual([2]);
  });

  it("answers 409, not 400, for a stale edit with an unknown id", async () => {
    const server = createMockServer([standup]);

    expect((await edit(server, [9], 5)).status).toBe(409);
  });
});

describe("mock server series", () => {
  /** Mondays; 4 March 2030 is one. */
  const repeat = { freq: "week" as const, every: 1, days: [0], monthBy: "date" as const, ends: "never" as const };
  const weekly = { ...standup, repeat };
  const monday = { start: "2030-03-11T09:00:00.000Z", end: "2030-03-11T09:15:00.000Z" };
  const change = { ...standup, ...monday, title: "Retro", people: [], repeat: null, version: 1 };
  const target = { scope: "one", occurrenceDate: "2030-03-11" };

  const listed = async (server: MockServer) =>
    ((await (await server.fetch(`/api/events?${RANGE}`)).json()) as { events: unknown[] }).events;

  it("lists each occurrence of a seeded series with its own date", async () => {
    const server = createMockServer([weekly]);

    expect(await listed(server)).toMatchObject(
      ["2030-03-04", "2030-03-11", "2030-03-18", "2030-03-25"].map((occurrenceDate) => ({
        id: 1,
        version: 1,
        occurrenceDate,
      })),
    );
    expect(server.events()).toMatchObject([{ occurrenceDate: null }]);
  });

  it("changes one date, answering the new event and logging the series", async () => {
    const server = createMockServer([weekly]);

    const response = await server.fetch("/api/events/1", send("PUT", { ...change, ...target }));

    expect(await response.json()).toMatchObject({ id: 2, title: "Retro", repeat: null, updatedBy: 1 });
    expect(server.events()).toMatchObject([
      { id: 1, version: 2, updatedBy: null },
      { id: 2, version: 1 },
    ]);
    expect(await listed(server)).toHaveLength(4);
    expect(server.changeLog()).toMatchObject([{ eventId: 1, eventTitle: "Retro", ...target }]);
  });

  it.each([
    ["without a scope", {}, /^scope: /],
    ["on a date the series does not have", { ...target, occurrenceDate: "2030-03-12" }, /^occurrenceDate: /],
  ])("answers 400 to a change %s", async (_case, sent, message) => {
    const server = createMockServer([weekly]);

    const response = await server.fetch("/api/events/1", send("PUT", { ...change, ...sent }));

    expect(response.status).toBe(400);
    expect((await response.json()).error.message).toMatch(message);
    expect(server.events()).toMatchObject([{ version: 1 }]);
  });

  it("deletes this and following", async () => {
    const server = createMockServer([weekly]);
    const body = { version: 1, scope: "following", occurrenceDate: "2030-03-18" };

    const response = await server.fetch("/api/events/1", send("DELETE", body));

    expect(response.status).toBe(204);
    expect(await listed(server)).toHaveLength(2);
    expect(server.changeLog()).toMatchObject([{ action: "removed", scope: "following" }]);
  });

  it("answers 400 to a range of more than 100 days", async () => {
    const server = createMockServer();

    const response = await server.fetch("/api/events?from=2030-01-01T00:00:00.000Z&to=2030-05-01T00:00:00.000Z");

    expect(response.status).toBe(400);
  });
});

function send(method: string, body?: unknown): RequestInit {
  return { method, headers: JSON_HEADERS, body: body === undefined ? undefined : JSON.stringify(body) };
}

async function codeOf(response: Response): Promise<[number, string]> {
  const body = (await response.json()) as { error: { code: string } };
  return [response.status, body.error.code];
}

async function sessionOf(server: MockServer): Promise<unknown> {
  return (await server.fetch("/api/device/session", send("POST"))).json();
}

describe("mock server devices", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it("starts registered to alice, an admin, with every name", async () => {
    const server = createMockServer();
    server.setDisabled("carol", true);

    expect(await sessionOf(server)).toEqual({
      status: "registered",
      nameId: 1,
      name: "alice",
      isAdmin: true,
      names: [
        { id: 1, name: "alice", isDisabled: false, colour: "blue" },
        { id: 2, name: "bob", isDisabled: false, colour: "purple" },
        { id: 3, name: "carol", isDisabled: true, colour: "coral" },
      ],
    });
  });

  it("gives a forgotten browser a code until it expires, and refuses it with 401", async () => {
    vi.useFakeTimers();
    const server = createMockServer();
    server.forgetThisDevice();

    const first = await sessionOf(server);
    expect(first).toMatchObject({ status: "pending", code: "K7M4QX" });
    expect(await sessionOf(server)).toEqual(first);
    vi.advanceTimersByTime(10 * 60_000);
    expect(await sessionOf(server)).toMatchObject({ status: "pending", code: "R2D9WF" });
    expect(await codeOf(await server.fetch(`/api/events?${RANGE}`))).toEqual([401, "device_unregistered"]);
    expect(await codeOf(await server.fetch("/api/admin/overview"))).toEqual([401, "device_unregistered"]);
  });

  it("answers blocked and 403 for a disabled name, and registered again once enabled", async () => {
    const server = createMockServer();
    server.setDisabled("alice", true);

    expect(await sessionOf(server)).toEqual({ status: "blocked" });
    expect(await codeOf(await server.fetch("/api/change-log"))).toEqual([403, "device_blocked"]);
    server.setDisabled("alice", false);
    expect(await sessionOf(server)).toMatchObject({ status: "registered" });
  });

  it("refuses a write that does not declare JSON with 400", async () => {
    const server = createMockServer();

    expect(await codeOf(await server.fetch("/api/device/session", { method: "POST" }))).toEqual([400, "bad_request"]);
    expect(await codeOf(await server.fetch("/api/admin/devices/1", { method: "DELETE" }))).toEqual([400, "bad_request"]);
  });

  it("refuses every admin route to a member", async () => {
    const server = createMockServer();
    server.registerThisDevice("bob");
    const routes: Array<[string, RequestInit | undefined]> = [
      ["/api/admin/overview", undefined],
      ["/api/admin/names", send("POST", { name: "jdoe" })],
      ["/api/admin/names/1", send("PATCH", { isDisabled: true })],
      ["/api/admin/devices", send("POST", { code: "K7M4QX", label: "x", nameId: 1 })],
      ["/api/admin/devices/1", send("DELETE")],
    ];

    for (const [path, init] of routes) {
      expect(await codeOf(await server.fetch(path, init)), path).toEqual([403, "admin_required"]);
    }
  });

  it("adds a name, refusing one that differs only by case", async () => {
    const server = createMockServer();

    expect((await server.fetch("/api/admin/names", send("POST", { name: " jdoe " }))).status).toBe(201);
    const taken = await server.fetch("/api/admin/names", send("POST", { name: "Alice" }));

    expect(await codeOf(taken)).toEqual([409, "name_taken"]);
    expect(server.overview().names.map((n) => n.name)).toEqual(["alice", "bob", "carol", "jdoe"]);
    expect(server.overview().log[0]).toMatchObject({ actor: "alice", action: "name_added", target: "jdoe" });
  });

  it("refuses an admin's own lockout with own_name and applies another name's change", async () => {
    const server = createMockServer();
    const patch = (id: number, body: object) => server.fetch(`/api/admin/names/${id}`, send("PATCH", body));

    expect(await codeOf(await patch(1, { isAdmin: false }))).toEqual([403, "own_name"]);
    expect(await codeOf(await patch(1, { isDisabled: true }))).toEqual([403, "own_name"]);
    expect(await codeOf(await patch(9, { isAdmin: true }))).toEqual([404, "not_found"]);
    expect((await patch(2, { isAdmin: true })).status).toBe(200);
    expect(server.overview().log[0]).toMatchObject({ action: "admin_given", target: "bob" });
  });

  it("registers a waiting code once, typed loosely, and removes the device again", async () => {
    const server = createMockServer();
    const code = server.addWaitingDevice();
    const typed = `${code.slice(0, 3)}-${code.slice(3)}`.toLowerCase();
    const input = { code: typed, label: "Kitchen tablet", nameId: 2 };

    const registered = await server.fetch("/api/admin/devices", send("POST", input));
    expect(registered.status).toBe(201);
    const { id } = (await registered.json()) as { id: number };

    expect(await codeOf(await server.fetch("/api/admin/devices", send("POST", input)))).toEqual([400, "code_invalid"]);
    expect((await server.fetch(`/api/admin/devices/${id}`, send("DELETE"))).status).toBe(204);
    expect(await codeOf(await server.fetch(`/api/admin/devices/${id}`, send("DELETE")))).toEqual([404, "not_found"]);
  });

  it("answers 400 bad_request when registering to a disabled or missing name", async () => {
    const server = createMockServer();
    server.setDisabled("bob", true);
    const code = server.addWaitingDevice();

    for (const nameId of [2, 9]) {
      const response = await server.fetch("/api/admin/devices", send("POST", { code, label: "x", nameId }));
      expect(await codeOf(response)).toEqual([400, "bad_request"]);
    }
  });

  it("blocks after ten wrong codes with Retry-After, until ten minutes from the first", async () => {
    vi.useFakeTimers();
    const server = createMockServer();
    const wrong = () => server.fetch("/api/admin/devices", send("POST", { code: "AAAAAA", label: "x", nameId: 2 }));
    for (let i = 0; i < 10; i += 1) expect((await wrong()).status).toBe(400);
    vi.advanceTimersByTime(3 * 60_000);

    const blocked = await wrong();

    expect(blocked.headers.get("Retry-After")).toBe("420");
    expect(await codeOf(blocked)).toEqual([429, "code_attempts"]);
    vi.advanceTimersByTime(7 * 60_000);
    expect((await wrong()).status).toBe(400);
  });
});

describe("mock server PATCH /api/me", () => {
  const patch = (server: MockServer, body: unknown) => server.fetch("/api/me", send("PATCH", body));

  it("hands out colours by id order and none past the twelfth, in the overview too", () => {
    const server = createMockServer();
    for (let i = 4; i <= 13; i += 1) server.addName(`name${i}`);

    const colours = server.overview().names.map((entry) => entry.colour);

    expect(colours.slice(0, 3)).toEqual(["blue", "purple", "coral"]);
    expect(colours[11]).toBe("slate");
    expect(colours[12]).toBeNull();
  });

  it("renames with a trimmed name, answers the full registered state and logs it", async () => {
    const server = createMockServer();

    const response = await patch(server, { name: "  Alicia " });

    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({
      status: "registered",
      nameId: 1,
      name: "Alicia",
      names: [{ id: 1, name: "Alicia", colour: "blue" }, { id: 2 }, { id: 3 }],
    });
    expect(server.overview().log[0]).toMatchObject({ action: "name_renamed", target: "alice to Alicia" });
  });

  it("accepts the own name in another case and unchanged values", async () => {
    const server = createMockServer();

    expect((await patch(server, { name: "ALICE", colour: "blue" })).status).toBe(200);
    expect((await patch(server, { name: "ALICE" })).status).toBe(200);
    expect(server.overview().log.filter((entry) => entry.action === "name_renamed")).toHaveLength(1);
  });

  it("refuses a name another name holds, in any case, with 409 name_taken", async () => {
    const server = createMockServer();

    expect(await codeOf(await patch(server, { name: "BOB" }))).toEqual([409, "name_taken"]);
    expect(server.overview().names[0].name).toBe("alice");
  });

  it("sets a free colour and refuses one another name holds with the taken list", async () => {
    const server = createMockServer();

    const set = await patch(server, { colour: "slate" });
    expect(set.status).toBe(200);
    expect(await set.json()).toMatchObject({ names: [{ id: 1, colour: "slate" }, { id: 2 }, { id: 3 }] });

    const taken = await patch(server, { colour: "purple" });
    expect(taken.status).toBe(409);
    expect(await taken.json()).toEqual({
      error: { code: "colour_taken", message: expect.any(String) },
      takenColours: ["purple", "coral"],
    });
    expect(server.overview().names[0].colour).toBe("slate");
  });

  it.each([{}, { name: "   " }, { name: "x".repeat(61) }, { colour: "mauve" }, { name: 3 }])(
    "refuses %j with 400 bad_request",
    async (body) => {
      expect(await codeOf(await patch(createMockServer(), body))).toEqual([400, "bad_request"]);
    },
  );
});
