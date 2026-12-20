import {
  adminDeviceSchema,
  adminNameSchema,
  adminOverviewSchema,
  deviceSessionSchema,
  errorBodySchema,
  eventListBodySchema,
  eventSchema,
} from "@calendar/shared";
import { serve, type ServerType } from "@hono/node-server";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { request } from "node:http";
import type { AddressInfo } from "node:net";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { createApp } from "./app.js";
import { openDatabase } from "./db.js";
import { asDevice, registerTestDevice } from "./testing/testDevice.js";

const clock = (): string => "2026-05-01T08:00:00.000Z";

/** `app` sends every request as a registered device under "alice". */
function setup() {
  const db = openDatabase(":memory:");
  const app = asDevice(createApp(db, { clock }), registerTestDevice(db));
  return { db, app };
}

type TestApp = ReturnType<typeof setup>["app"];

function eventBody(overrides: Record<string, unknown> = {}) {
  return {
    title: "Team lunch",
    start: "2026-05-02T10:00:00.000Z",
    end: "2026-05-02T11:00:00.000Z",
    timeZone: "UTC",
    people: [],
    repeat: null,
    ...overrides,
  };
}

function send(app: TestApp, method: string, path: string, body?: unknown) {
  return app.request(path, {
    method,
    headers: { "content-type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}

async function create(app: TestApp, overrides: Record<string, unknown> = {}) {
  const res = await send(app, "POST", "/api/events", eventBody(overrides));
  return (await res.json()) as { id: number; version: number; title: string };
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe("GET /api/events", () => {
  it("returns events in the range, earliest start first", async () => {
    const { app } = setup();
    await create(app, { title: "Later", start: "2026-05-20T10:00:00.000Z", end: "2026-05-20T11:00:00.000Z" });
    await create(app, { title: "Earlier" });
    await create(app, { title: "Other month", start: "2026-07-02T10:00:00.000Z", end: "2026-07-02T11:00:00.000Z" });

    const res = await app.request("/api/events?from=2026-05-01T00:00:00.000Z&to=2026-05-31T23:59:59.000Z");
    const body = (await res.json()) as { events: { title: string }[] };

    expect(res.status).toBe(200);
    expect(body.events.map((e) => e.title)).toEqual(["Earlier", "Later"]);
  });

  it.each(["", "?from=2026-05-01T00:00:00.000Z", "?from=nope&to=2026-05-31T00:00:00.000Z"])(
    "returns 400 with an error body for range %j",
    async (query) => {
      const { app } = setup();
      const res = await app.request(`/api/events${query}`);

      expect(res.status).toBe(400);
      expect(errorBodySchema.parse(await res.json()).error.code).toBe("bad_request");
    },
  );
});

describe("GET /api/events/:id", () => {
  it("returns the event", async () => {
    const { app } = setup();
    const created = await create(app);
    const res = await app.request(`/api/events/${created.id}`);

    expect(res.status).toBe(200);
    expect(((await res.json()) as { title: string }).title).toBe("Team lunch");
  });

  it("returns 404 with an error body for an unknown id", async () => {
    const { app } = setup();
    const res = await app.request("/api/events/99");

    expect(res.status).toBe(404);
    expect(errorBodySchema.parse(await res.json()).error.code).toBe("not_found");
  });
});

describe("POST /api/events", () => {
  it("returns 201 with the event at version 1 and logs one added row", async () => {
    const { app } = setup();
    const res = await send(app, "POST", "/api/events", eventBody());
    const event = (await res.json()) as { version: number };
    const log = (await (await app.request("/api/change-log")).json()) as {
      entries: { action: string }[];
    };

    expect(res.status).toBe(201);
    expect(event.version).toBe(1);
    expect(event).not.toHaveProperty("category");
    expect(log.entries.map((e) => e.action)).toEqual(["added"]);
  });

  it("returns 201 and ignores a category sent by an old page", async () => {
    const { app } = setup();
    const res = await send(app, "POST", "/api/events", eventBody({ category: "social" }));

    expect(res.status).toBe(201);
    expect(await res.json()).not.toHaveProperty("category");
  });

  it("returns 400 naming title when the title is missing and stores nothing", async () => {
    const { app, db } = setup();
    const res = await send(app, "POST", "/api/events", eventBody({ title: undefined }));
    const body = errorBodySchema.parse(await res.json());

    expect(res.status).toBe(400);
    expect(body.error.message).toContain("title");
    expect(db.prepare("SELECT COUNT(*) AS n FROM events").get()).toEqual({ n: 0 });
  });

  it.each([
    ["is missing", undefined],
    ["holds an unknown id", [99]],
  ])("returns 400 naming people when people %s and stores nothing", async (_case, people) => {
    const { app, db } = setup();
    const res = await send(app, "POST", "/api/events", eventBody({ people }));
    const body = errorBodySchema.parse(await res.json());

    expect(res.status).toBe(400);
    expect(body.error.code).toBe("bad_request");
    expect(body.error.message).toMatch(/^people: /);
    expect(db.prepare("SELECT COUNT(*) AS n FROM events").get()).toEqual({ n: 0 });
  });

  it("answers the stored ids in ascending order", async () => {
    const { app, db } = setup();
    db.exec("INSERT INTO names (name) VALUES ('bob'), ('carol')");

    const res = await send(app, "POST", "/api/events", eventBody({ people: [2, 1, 2] }));

    expect(res.status).toBe(201);
    expect(await res.json()).toMatchObject({ people: [1, 2] });
  });

  it.each([
    ["before", "2026-05-02T09:00:00.000Z"],
    ["at", "2026-05-02T10:00:00.000Z"],
    ["on a later day than", "2026-05-03T11:00:00.000Z"],
  ])("returns 400 naming end when a timed end is %s the start", async (_case, end) => {
    const { app } = setup();
    const res = await send(app, "POST", "/api/events", eventBody({ end }));

    expect(res.status).toBe(400);
    expect(errorBodySchema.parse(await res.json()).error.message).toMatch(/^end: /);
  });

  it.each([
    ["end", undefined],
    ["repeat", undefined],
    ["timeZone", undefined],
    ["timeZone", "Mars/Olympus"],
  ])("returns 400 naming %s when it is %j and stores nothing", async (field, value) => {
    const { app, db } = setup();
    const res = await send(app, "POST", "/api/events", eventBody({ [field]: value }));

    expect(res.status).toBe(400);
    expect(errorBodySchema.parse(await res.json()).error.message).toMatch(new RegExp(`^${field}: `));
    expect(db.prepare("SELECT COUNT(*) AS n FROM events").get()).toEqual({ n: 0 });
  });

  it("stores a null end and reads it back with the time zone", async () => {
    const { app } = setup();

    const created = await create(app, { end: null });
    const res = await app.request(`/api/events/${created.id}`);

    expect(await res.json()).toMatchObject({ end: null, timeZone: "UTC" });
  });

  it("accepts a timed end on the same day in the zone but not in UTC", async () => {
    const { app } = setup();
    const range = { start: "2026-05-02T23:00:00.000Z", end: "2026-05-03T01:00:00.000Z" };

    const res = await send(app, "POST", "/api/events", eventBody({ ...range, timeZone: "Pacific/Auckland" }));

    expect(res.status).toBe(201);
  });

  it("returns 400 for malformed JSON", async () => {
    const { app } = setup();
    const res = await app.request("/api/events", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: "{not json",
    });
    const body = errorBodySchema.parse(await res.json());

    expect(res.status).toBe(400);
    expect(body.error.code).toBe("bad_request");
    expect(body.error.message).toContain("valid JSON");
  });
});

describe("PUT /api/events/:id", () => {
  it("returns 400 naming people for an unknown id and keeps the event", async () => {
    const { app } = setup();
    const created = await create(app);

    const res = await send(app, "PUT", `/api/events/${created.id}`, eventBody({ version: 1, people: [99] }));

    expect(res.status).toBe(400);
    expect(errorBodySchema.parse(await res.json()).error.message).toMatch(/^people: /);
    expect(await (await app.request(`/api/events/${created.id}`)).json()).toMatchObject({ version: 1 });
  });

  it("returns 409, not 400, for a stale edit with an unknown id", async () => {
    const { app } = setup();
    const created = await create(app);
    await send(app, "PUT", `/api/events/${created.id}`, eventBody({ version: 1 }));

    const res = await send(app, "PUT", `/api/events/${created.id}`, eventBody({ version: 1, people: [99] }));

    expect(res.status).toBe(409);
  });

  it("returns 200 with version raised by 1 and logs an edited row", async () => {
    const { app } = setup();
    const created = await create(app);
    const res = await send(app, "PUT", `/api/events/${created.id}`, eventBody({ title: "Dinner", version: 1 }));
    const event = (await res.json()) as { version: number; title: string };
    const log = (await (await app.request("/api/change-log")).json()) as {
      entries: { action: string }[];
    };

    expect(res.status).toBe(200);
    expect(event).toMatchObject({ version: 2, title: "Dinner" });
    expect(log.entries.map((e) => e.action)).toEqual(["edited", "added"]);
  });

  it("returns 404 for a missing event", async () => {
    const { app } = setup();
    const res = await send(app, "PUT", "/api/events/42", eventBody({ version: 1 }));

    expect(res.status).toBe(404);
  });

  it("returns 409 with the current event on a stale edit and keeps the first values", async () => {
    const { app } = setup();
    const created = await create(app);
    const first = await send(app, "PUT", `/api/events/${created.id}`, eventBody({ title: "First", version: 1 }));
    const second = await send(app, "PUT", `/api/events/${created.id}`, eventBody({ title: "Second", version: 1 }));
    const body = (await second.json()) as { error: { code: string }; current: { version: number; title: string } };
    const stored = (await (await app.request(`/api/events/${created.id}`)).json()) as { title: string };

    expect(first.status).toBe(200);
    expect(second.status).toBe(409);
    expect(body.error.code).toBe("version_conflict");
    expect(body.current).toMatchObject({ version: 2, title: "First" });
    expect(stored.title).toBe("First");
  });
});

describe("DELETE /api/events/:id", () => {
  it("returns 204, removes the event and logs a removed row", async () => {
    const { app } = setup();
    const created = await create(app);
    const res = await send(app, "DELETE", `/api/events/${created.id}`, { version: 1 });
    const after = await app.request(`/api/events/${created.id}`);
    const log = (await (await app.request("/api/change-log")).json()) as {
      entries: { action: string }[];
    };

    expect(res.status).toBe(204);
    expect(after.status).toBe(404);
    expect(log.entries.map((e) => e.action)).toEqual(["removed", "added"]);
  });

  it("returns 409 on a stale delete and keeps the event", async () => {
    const { app } = setup();
    const created = await create(app);
    const res = await send(app, "DELETE", `/api/events/${created.id}`, { version: 5 });
    const after = await app.request(`/api/events/${created.id}`);

    expect(res.status).toBe(409);
    expect(after.status).toBe(200);
  });
});

describe("repeating events", () => {
  /** Saturdays; 2 May 2026 is one. */
  const weekly = { freq: "week", every: 1, days: [5], monthBy: "date", ends: "never" };
  const FOUR_WEEKS = "from=2026-05-01T00:00:00.000Z&to=2026-05-28T00:00:00.000Z";

  async function setupSeries() {
    const { app, db } = setup();
    await create(app, { repeat: weekly });
    return { app, db };
  }

  const listed = async (app: TestApp) =>
    eventListBodySchema.parse(await (await app.request(`/api/events?${FOUR_WEEKS}`)).json()).events;

  it("lists four occurrences of a weekly series over four weeks", async () => {
    const { app } = await setupSeries();

    const events = await listed(app);

    expect(events.map((event) => [event.id, event.version, event.occurrenceDate])).toEqual([
      [1, 1, "2026-05-02"],
      [1, 1, "2026-05-09"],
      [1, 1, "2026-05-16"],
      [1, 1, "2026-05-23"],
    ]);
  });

  it.each([
    [200, "100 days", "2026-08-09T00:00:00.000Z"],
    [400, "longer than 100 days", "2026-08-09T00:00:00.001Z"],
  ])("answers %i for a range of %s", async (status, _case, to) => {
    const { app } = setup();

    const res = await app.request(`/api/events?from=2026-05-01T00:00:00.000Z&to=${to}`);

    expect(res.status).toBe(status);
  });

  it("answers repeat, occurrenceDate and updatedBy for a one-off", async () => {
    const { app } = setup();

    const res = await send(app, "POST", "/api/events", eventBody());

    expect(eventSchema.parse(await res.json())).toMatchObject({ repeat: null, occurrenceDate: null, updatedBy: 1 });
  });

  it("answers the stored series without occurrenceDate and one occurrence with it", async () => {
    const { app } = await setupSeries();

    const stored = await (await app.request("/api/events/1")).json();
    const occurrence = await (await app.request("/api/events/1?occurrenceDate=2026-05-09")).json();

    expect(stored).toMatchObject({ repeat: weekly, occurrenceDate: null, start: "2026-05-02T10:00:00.000Z" });
    expect(occurrence).toMatchObject({ occurrenceDate: "2026-05-09", start: "2026-05-09T10:00:00.000Z" });
  });

  it("answers 404 for a deleted occurrence", async () => {
    const { app } = await setupSeries();
    const target = { version: 1, scope: "one", occurrenceDate: "2026-05-09" };

    const deleted = await send(app, "DELETE", "/api/events/1", target);
    const res = await app.request("/api/events/1?occurrenceDate=2026-05-09");

    expect(deleted.status).toBe(204);
    expect(res.status).toBe(404);
  });

  it("answers 400 for an occurrenceDate that is no date", async () => {
    const { app } = await setupSeries();

    const res = await app.request("/api/events/1?occurrenceDate=soon");

    expect(res.status).toBe(400);
    expect(errorBodySchema.parse(await res.json()).error.message).toMatch(/^occurrenceDate: /);
  });

  it("answers 400 naming repeat for a rule with no date and stores nothing", async () => {
    const { app, db } = setup();
    const repeat = { ...weekly, days: [0], ends: "date", until: "2026-05-03" };

    const res = await send(app, "POST", "/api/events", eventBody({ repeat }));

    expect(res.status).toBe(400);
    expect(errorBodySchema.parse(await res.json()).error.message).toMatch(/^repeat: /);
    expect(db.prepare("SELECT COUNT(*) AS n FROM events").get()).toEqual({ n: 0 });
  });

  it.each([
    ["timeZone", "a change of all events in another zone", { scope: "all", timeZone: "Europe/London" }],
    ["timeZone", "a change of following events in another zone", { scope: "following", timeZone: "Europe/London" }],
    ["scope", "a change without a scope", { scope: undefined }],
    ["occurrenceDate", "a change on a date the series does not have", { occurrenceDate: "2026-05-10" }],
  ])("answers 400 naming %s to %s and changes nothing", async (field, _case, overrides) => {
    const { app } = await setupSeries();
    const body = { version: 1, repeat: weekly, scope: "all", occurrenceDate: "2026-05-09", ...overrides };

    const res = await send(app, "PUT", "/api/events/1", eventBody(body));

    expect(res.status).toBe(400);
    expect(errorBodySchema.parse(await res.json()).error.message).toMatch(new RegExp(`^${field}: `));
    expect(await (await app.request("/api/events/1")).json()).toMatchObject({ version: 1 });
  });

  it("answers 400 to a delete of a series with only its version", async () => {
    const { app } = await setupSeries();

    const res = await send(app, "DELETE", "/api/events/1", { version: 1 });

    expect(res.status).toBe(400);
    expect(await listed(app)).toHaveLength(4);
  });

  it("answers 400 to a change of a one-off that names a scope", async () => {
    const { app } = setup();
    await create(app);

    const res = await send(app, "PUT", "/api/events/1", eventBody({ version: 1, scope: "all" }));

    expect(res.status).toBe(400);
    expect(await (await app.request("/api/events/1")).json()).toMatchObject({ version: 1 });
  });

  it("refuses the second save of two people who opened different occurrences", async () => {
    const { app } = await setupSeries();
    const save = (date: string) =>
      send(
        app,
        "PUT",
        "/api/events/1",
        eventBody({
          start: `${date}T10:00:00.000Z`,
          end: `${date}T11:00:00.000Z`,
          version: 1,
          scope: "one",
          occurrenceDate: date,
        }),
      );

    const first = await save("2026-05-09");
    const second = await save("2026-05-16");
    const body = (await second.json()) as { error: { code: string }; current: unknown };

    expect(first.status).toBe(200);
    expect(second.status).toBe(409);
    expect(body.error.code).toBe("version_conflict");
    expect(eventSchema.parse(body.current)).toMatchObject({ version: 2, occurrenceDate: null, repeat: weekly });
  });
});

describe("GET /api/change-log", () => {
  it("returns entries newest first", async () => {
    const { app } = setup();
    const created = await create(app, { title: "One" });
    await send(app, "PUT", `/api/events/${created.id}`, eventBody({ title: "Two", version: 1 }));
    await send(app, "DELETE", `/api/events/${created.id}`, { version: 2 });
    const body = (await (await app.request("/api/change-log")).json()) as {
      entries: { action: string }[];
    };

    expect(body.entries.map((e) => e.action)).toEqual(["removed", "edited", "added"]);
  });

  it("returns only entries older than before and honours limit", async () => {
    const { app } = setup();
    const created = await create(app);
    await send(app, "PUT", `/api/events/${created.id}`, eventBody({ version: 1 }));
    await send(app, "PUT", `/api/events/${created.id}`, eventBody({ version: 2 }));
    const page = (await (await app.request("/api/change-log?limit=1")).json()) as {
      entries: { id: number }[];
    };
    const older = (await (await app.request(`/api/change-log?before=${page.entries[0].id}`)).json()) as {
      entries: { id: number }[];
    };

    expect(page.entries).toHaveLength(1);
    expect(older.entries.map((e) => e.id)).toEqual([2, 1]);
  });

  it("returns 400 for a bad limit", async () => {
    const { app } = setup();
    const res = await app.request("/api/change-log?limit=abc");

    expect(res.status).toBe(400);
  });
});

describe("error shape", () => {
  it("returns 404 in the error shape for an unknown route", async () => {
    const { app } = setup();
    const res = await app.request("/api/nothing");

    expect(res.status).toBe(404);
    expect(errorBodySchema.parse(await res.json()).error.code).toBe("not_found");
  });

  it("returns 500 in the error shape without a stack on an unexpected fault", async () => {
    const { app, db } = setup();
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    db.close();
    const res = await app.request("/api/events?from=2026-05-01T00:00:00.000Z&to=2026-05-31T00:00:00.000Z");
    const text = await res.text();

    expect(res.status).toBe(500);
    expect(errorBodySchema.parse(JSON.parse(text)).error.code).toBe("internal");
    expect(text).not.toContain("at ");
  });

  it("runs the optional middleware before api routes", async () => {
    const db = openDatabase(":memory:");
    const app = createApp(db, {
      middleware: (c) => c.json({ error: { code: "rate_limited", message: "slow down" } }, 429),
    });
    const res = await app.request("/api/events");

    expect(res.status).toBe(429);
  });
});

function logRows(db: ReturnType<typeof openDatabase>) {
  return db
    .prepare(
      `SELECT n.name AS editor, c.action, c.event_title AS title
       FROM change_log c JOIN names n ON n.id = c.editor_id ORDER BY c.id`,
    )
    .all() as { editor: string; action: string; title: string }[];
}

describe("editor name in the change log", () => {
  /** One database seen by a device named "alice" and one named "bob". */
  function setupTwoDevices() {
    const db = openDatabase(":memory:");
    const app = createApp(db, { clock });
    const bobDevice = registerTestDevice(db, { name: "bob" });
    return {
      db,
      alice: asDevice(app, registerTestDevice(db, { name: "alice" })),
      bob: asDevice(app, bobDevice),
      bobDevice,
    };
  }

  it("takes the name from the device and ignores an editor in the body", async () => {
    const { db, bob } = setupTwoDevices();

    const res = await send(bob, "POST", "/api/events", eventBody({ editor: "alice" }));

    expect(res.status).toBe(201);
    expect(logRows(db)).toEqual([{ editor: "bob", action: "added", title: "Team lunch" }]);
  });

  it("ignores an editor that used to be refused", async () => {
    const { db, alice } = setupTwoDevices();

    for (const editor of ["", "x".repeat(61), 7]) {
      expect((await send(alice, "POST", "/api/events", eventBody({ editor }))).status).toBe(201);
    }

    expect(logRows(db).map((row) => row.editor)).toEqual(["alice", "alice", "alice"]);
  });

  it("adds one entry per write under the writing device, and none for a failed write", async () => {
    const { db, alice, bob } = setupTwoDevices();
    const created = await create(alice);
    await send(bob, "PUT", `/api/events/${created.id}`, eventBody({ title: "Team dinner", version: 1 }));
    await send(alice, "DELETE", `/api/events/${created.id}`, { version: 2 });
    expect(logRows(db)).toEqual([
      { editor: "alice", action: "added", title: "Team lunch" },
      { editor: "bob", action: "edited", title: "Team dinner" },
      { editor: "alice", action: "removed", title: "Team dinner" },
    ]);

    const other = await create(alice);
    const before = logRows(db).length;
    const stale = await send(alice, "PUT", `/api/events/${other.id}`, eventBody({ version: 9 }));
    const missing = await send(alice, "PUT", "/api/events/999", eventBody({ version: 1 }));
    const staleDelete = await send(bob, "DELETE", `/api/events/${other.id}`, { version: 9 });
    expect([stale.status, missing.status, staleDelete.status]).toEqual([409, 404, 409]);
    expect(logRows(db)).toHaveLength(before);
  });

  it("still shows the name after the device is removed and the name disabled", async () => {
    const { db, alice, bob, bobDevice } = setupTwoDevices();
    await create(bob);
    db.prepare("UPDATE names SET is_admin = 1 WHERE name = 'alice'").run();

    const removed = await send(alice, "DELETE", `/api/admin/devices/${bobDevice.deviceId}`);
    await send(alice, "PATCH", `/api/admin/names/${bobDevice.nameId}`, { isDisabled: true });
    const log = (await (await alice.request("/api/change-log")).json()) as {
      entries: { editor: string }[];
    };

    expect(removed.status).toBe(204);
    expect(log.entries.map((entry) => entry.editor)).toEqual(["bob"]);
  });
});

const EVENT_REQUESTS: [method: string, path: string, body?: unknown][] = [
  ["GET", "/api/events?from=2026-05-01T00:00:00.000Z&to=2026-05-31T00:00:00.000Z"],
  ["GET", "/api/events/1"],
  ["POST", "/api/events", eventBody()],
  ["PUT", "/api/events/1", eventBody({ title: "Changed", version: 1 })],
  ["DELETE", "/api/events/1", { version: 1 }],
  ["GET", "/api/change-log"],
];

describe("device check", () => {
  /** A database holding one event, and the app without a cookie. */
  async function setupWithEvent() {
    const db = openDatabase(":memory:");
    const app = createApp(db, { clock });
    const device = registerTestDevice(db);
    await create(asDevice(app, device), { title: "mock secret title" });
    const stored = () => ({
      events: db.prepare("SELECT * FROM events").all(),
      log: db.prepare("SELECT * FROM change_log").all(),
    });
    return { db, app, device, stored };
  }

  async function expectRefusal(res: Response, status: number, code: string): Promise<void> {
    const text = await res.text();
    expect(res.status).toBe(status);
    expect(errorBodySchema.parse(JSON.parse(text)).error.code).toBe(code);
    expect(Object.keys(JSON.parse(text) as object)).toEqual(["error"]);
    expect(text).not.toContain("mock secret title");
    expect(res.headers.get("set-cookie")).toBeNull();
  }

  it.each(EVENT_REQUESTS)(
    "answers 401 to %s %s without a registered device and changes nothing",
    async (method, path, body) => {
      const { db, app, stored } = await setupWithEvent();
      const waiting = await app.request("/api/device/session", {
        method: "POST",
        headers: { "content-type": "application/json" },
      });
      const cookie = waiting.headers.get("set-cookie")?.split(";")[0] ?? "";
      const before = stored();
      const devices = db.prepare("SELECT count(*) AS n FROM devices").get();

      const cookies: Record<string, string>[] = [
        {},
        { cookie },
        { cookie: "calendar_device=mock-forged-token" },
      ];
      for (const headers of cookies) {
        const res = await app.request(path, {
          method,
          headers: { "content-type": "application/json", ...headers },
          body: body === undefined ? undefined : JSON.stringify(body),
        });
        await expectRefusal(res, 401, "device_unregistered");
      }

      expect(stored()).toEqual(before);
      expect(db.prepare("SELECT count(*) AS n FROM devices").get()).toEqual(devices);
    },
  );

  it.each(EVENT_REQUESTS)(
    "answers 403 to %s %s from a blocked device and changes nothing",
    async (method, path, body) => {
      const { db, app, device, stored } = await setupWithEvent();
      db.exec("UPDATE names SET is_disabled = 1");
      const before = stored();

      const res = await send(asDevice(app, device), method, path, body);

      await expectRefusal(res, 403, "device_blocked");
      expect(stored()).toEqual(before);
    },
  );

  it.each([
    ["GET", "/api/device/session"],
    ["POST", "/api/device/session/"],
    ["POST", "/api/device/session/x"],
    ["GET", "/api/foo"],
    ["GET", "/api"],
  ])("exempts only the session request, not %s %s", async (method, path) => {
    const app = createApp(openDatabase(":memory:"), { clock });

    const res = await app.request(path, { method, headers: { "content-type": "application/json" } });

    await expectRefusal(res, 401, "device_unregistered");
  });

  it("runs the rate limit before the device check", async () => {
    const app = createApp(openDatabase(":memory:"), {
      middleware: async (c) => c.json({ error: { code: "rate_limited", message: "slow down" } }, 429),
    });

    expect((await app.request("/api/device/session", { method: "POST" })).status).toBe(429);
  });
});

describe("JSON content type check", () => {
  it.each([
    ["POST", "/api/events"],
    ["PUT", "/api/events/1"],
    ["PATCH", "/api/events/1"],
    ["DELETE", "/api/events/1"],
    ["POST", "/api/device/session"],
  ])("answers 400 to %s %s with another content type or none", async (method, path) => {
    const { db, app } = setup();

    const contentTypes: Record<string, string>[] = [
      {},
      { "content-type": "application/x-www-form-urlencoded" },
      { "content-type": "text/plain; application/json" },
    ];
    for (const headers of contentTypes) {
      const res = await app.request(path, { method, headers });

      expect(res.status).toBe(400);
      expect(errorBodySchema.parse(await res.json()).error.code).toBe("bad_request");
    }
    expect(db.prepare("SELECT count(*) AS n FROM devices").get()).toEqual({ n: 1 });
  });

  it("accepts JSON with parameters and capitals", async () => {
    const { app } = setup();

    const res = await app.request("/api/events", {
      method: "POST",
      headers: { "content-type": "Application/JSON ; charset=utf-8" },
      body: JSON.stringify(eventBody()),
    });

    expect(res.status).toBe(201);
  });
});

describe("POST /api/device/session", () => {
  function setupSession() {
    const db = openDatabase(":memory:");
    const app = createApp(db, { clock });
    const ask = (cookie?: string) =>
      app.request("/api/device/session", {
        method: "POST",
        headers: { "content-type": "application/json", ...(cookie ? { cookie } : {}) },
      });
    return { db, ask };
  }

  const cookieOf = (res: Response): string => res.headers.get("set-cookie")?.split(";")[0] ?? "";

  it("gives a new device a pending state and a cookie scripts cannot read", async () => {
    const { ask } = setupSession();

    const res = await ask();

    expect(res.status).toBe(200);
    expect(deviceSessionSchema.parse(await res.json()).status).toBe("pending");
    const [pair, ...attributes] = (res.headers.get("set-cookie") ?? "").split("; ");
    expect(pair).toMatch(/^calendar_device=[A-Za-z0-9_-]{43}$/);
    expect(attributes.sort()).toEqual(["HttpOnly", "Max-Age=34560000", "Path=/", "SameSite=Strict"]);
  });

  it("renews the same cookie on every state request", async () => {
    const { ask } = setupSession();
    const first = await ask();

    const second = await ask(cookieOf(first));

    expect(second.headers.get("set-cookie")).toBe(first.headers.get("set-cookie"));
  });

  it("replaces a token it does not recognise", async () => {
    const { ask } = setupSession();

    const res = await ask("calendar_device=mock-forged-token");

    expect(cookieOf(res)).not.toContain("mock-forged-token");
    expect(cookieOf(res)).toMatch(/^calendar_device=.{43}$/);
  });

  it("answers registered and blocked for a registered device", async () => {
    const { db, ask } = setupSession();
    const device = registerTestDevice(db, { name: "bob", isAdmin: true });

    expect(await (await ask(device.cookie)).json()).toEqual({
      status: "registered",
      nameId: 1,
      name: "bob",
      isAdmin: true,
      names: [{ id: 1, name: "bob", isDisabled: false, colour: null }],
    });
    db.exec("UPDATE names SET is_disabled = 1");
    expect(await (await ask(device.cookie)).json()).toEqual({ status: "blocked" });
  });
});

const ADMIN_REQUESTS: [method: string, path: string, body?: unknown][] = [
  ["GET", "/api/admin"],
  ["GET", "/api/admin/overview"],
  ["POST", "/api/admin/names", { name: "carol", isAdmin: true }],
  ["PATCH", "/api/admin/names/1", { isDisabled: true }],
  ["POST", "/api/admin/devices", { code: "ABC234", label: "Phone", nameId: 1 }],
  ["DELETE", "/api/admin/devices/1"],
];

describe("admin routes", () => {
  /** An admin "alice" and a member "bob" on one app. */
  function setupAdmin() {
    const db = openDatabase(":memory:");
    const app = createApp(db, { clock });
    const alice = registerTestDevice(db, { name: "alice", isAdmin: true });
    const bob = registerTestDevice(db, { name: "bob" });
    const stored = () => ({
      names: db.prepare("SELECT * FROM names").all(),
      devices: db.prepare("SELECT id, name_id, label FROM devices").all(),
      log: db.prepare("SELECT * FROM admin_log").all(),
    });
    async function waitingCode(): Promise<string> {
      const res = await app.request("/api/device/session", {
        method: "POST",
        headers: { "content-type": "application/json" },
      });
      return ((await res.json()) as { code: string }).code;
    }
    return { stored, waitingCode, bob, admin: asDevice(app, alice), member: asDevice(app, bob) };
  }

  async function errorCodeOf(res: Response): Promise<string> {
    return errorBodySchema.parse(await res.json()).error.code;
  }

  it.each(ADMIN_REQUESTS)("answers 403 to a member for %s %s", async (method, path, body) => {
    const { member, stored } = setupAdmin();
    const before = stored();

    const res = await send(member, method, path, body);

    expect(res.status).toBe(403);
    expect(await errorCodeOf(res)).toBe("admin_required");
    expect(stored()).toEqual(before);
  });

  it.each(ADMIN_REQUESTS)("answers 401 without a device to %s %s", async (method, path, body) => {
    const app = createApp(openDatabase(":memory:"), { clock });

    const res = await app.request(path, {
      method,
      headers: { "content-type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
    });

    expect(res.status).toBe(401);
    expect(await errorCodeOf(res)).toBe("device_unregistered");
  });

  it("adds a name, registers a device to it, disables it and removes the device", async () => {
    const { admin, waitingCode } = setupAdmin();
    const code = await waitingCode();

    const added = await send(admin, "POST", "/api/admin/names", { name: " carol " });
    const carol = adminNameSchema.parse(await added.json());
    const registered = await send(admin, "POST", "/api/admin/devices", {
      code: `${code.slice(0, 3)}-${code.slice(3)}`.toLowerCase(),
      label: "Kitchen tablet",
      nameId: carol.id,
    });
    const device = adminDeviceSchema.parse(await registered.json());
    const changed = await send(admin, "PATCH", `/api/admin/names/${carol.id}`, { isDisabled: true });
    const overview = adminOverviewSchema.parse(
      await (await admin.request("/api/admin/overview")).json(),
    );
    const removed = await send(admin, "DELETE", `/api/admin/devices/${device.id}`);

    expect([added.status, registered.status, changed.status, removed.status]).toEqual([
      201, 201, 200, 204,
    ]);
    expect(overview.names.map((entry) => entry.name)).toEqual(["alice", "bob", "carol"]);
    expect(overview.names[2]).toMatchObject({
      isDisabled: true,
      devices: [{ label: "Kitchen tablet" }],
    });
    expect(overview.log.map((entry) => entry.action)).toEqual([
      "name_disabled",
      "device_registered",
      "name_added",
    ]);
  });

  it("answers 404 to removing a removed device again and logs nothing", async () => {
    const { admin, bob, stored } = setupAdmin();
    await send(admin, "DELETE", `/api/admin/devices/${bob.deviceId}`);
    const before = stored();

    const res = await send(admin, "DELETE", `/api/admin/devices/${bob.deviceId}`);

    expect(res.status).toBe(404);
    expect(await errorCodeOf(res)).toBe("not_found");
    expect(stored()).toEqual(before);
  });

  it("answers an empty overview log before any admin action", async () => {
    const { admin } = setupAdmin();

    const overview = await (await admin.request("/api/admin/overview")).json();

    expect(adminOverviewSchema.parse(overview).log).toEqual([]);
  });

  const device = { code: "000000", label: "Phone", nameId: 2 };

  it.each<[string, string, string, unknown, number, string]>([
    ["an empty name", "POST", "/api/admin/names", { name: "  " }, 400, "bad_request"],
    ["a taken name", "POST", "/api/admin/names", { name: "Alice" }, 409, "name_taken"],
    ["disabling the own name", "PATCH", "/api/admin/names/1", { isDisabled: true }, 403, "own_name"],
    ["removing the own right", "PATCH", "/api/admin/names/1", { isAdmin: false }, 403, "own_name"],
    ["both changes at once", "PATCH", "/api/admin/names/2", { isAdmin: true, isDisabled: true }, 400, "bad_request"],
    ["neither change", "PATCH", "/api/admin/names/2", {}, 400, "bad_request"],
    ["a missing name", "PATCH", "/api/admin/names/99", { isAdmin: true }, 404, "not_found"],
    ["a wrong code", "POST", "/api/admin/devices", device, 400, "code_invalid"],
    ["an empty label", "POST", "/api/admin/devices", { ...device, label: " " }, 400, "bad_request"],
    ["no picked name", "POST", "/api/admin/devices", { code: "000000", label: "Phone" }, 400, "bad_request"],
    ["a missing owner", "POST", "/api/admin/devices", { ...device, nameId: 99 }, 400, "bad_request"],
    ["a missing device", "DELETE", "/api/admin/devices/99", undefined, 404, "not_found"],
  ])("refuses %s and logs nothing", async (_case, method, path, body, status, code) => {
    const { admin, stored } = setupAdmin();
    const before = stored();

    const res = await send(admin, method, path, body);

    expect(res.status).toBe(status);
    expect(await errorCodeOf(res)).toBe(code);
    expect(stored()).toEqual(before);
  });

  it("answers 429 with Retry-After after 10 wrong codes", async () => {
    const { admin, waitingCode, bob } = setupAdmin();
    const register = (code: string) =>
      send(admin, "POST", "/api/admin/devices", { code, label: "Phone", nameId: bob.nameId });
    for (let i = 0; i < 10; i += 1) {
      expect((await register("000000")).status).toBe(400);
    }

    const res = await register(await waitingCode());

    expect(res.status).toBe(429);
    expect(res.headers.get("Retry-After")).toBe("600");
    expect(await errorCodeOf(res)).toBe("code_attempts");
  });
});

describe("PATCH /api/me", () => {
  const errorCodeOf = async (res: Response) => errorBodySchema.parse(await res.json()).error.code;

  function setupMe() {
    const db = openDatabase(":memory:");
    const app = createApp(db, { clock });
    const alice = registerTestDevice(db, { name: "alice", isAdmin: true });
    const bob = registerTestDevice(db, { name: "bob" });
    db.prepare("INSERT INTO names_to_colours (name_id, colour_id) SELECT n.id, c.colour_id FROM names n, colours c WHERE c.colour = 'blue' AND n.name = 'alice'").run();
    return { db, app, alice: asDevice(app, alice), bob: asDevice(app, bob), bobDevice: bob };
  }

  it("lets a member rename themselves and answers with their new state", async () => {
    const { bob } = setupMe();

    const res = await send(bob, "PATCH", "/api/me", { name: "  Bobby " });

    expect(res.status).toBe(200);
    const session = deviceSessionSchema.parse(await res.json());
    expect(session).toMatchObject({ status: "registered", name: "Bobby", isAdmin: false });
  });

  it("lets a member pick a free colour that every device then sees", async () => {
    const { bob, alice } = setupMe();

    const res = await send(bob, "PATCH", "/api/me", { colour: "teal" });

    expect(res.status).toBe(200);
    const overview = adminOverviewSchema.parse(await (await send(alice, "GET", "/api/admin/overview")).json());
    expect(overview.names.map((entry) => entry.colour)).toEqual(["blue", "teal"]);
    const session = deviceSessionSchema.parse(await (await send(alice, "POST", "/api/device/session")).json());
    expect(session.status === "registered" && session.names.map((entry) => entry.colour)).toEqual([
      "blue",
      "teal",
    ]);
  });

  it("answers 409 colour_taken with the taken colours for a colour someone else holds", async () => {
    const { bob, db } = setupMe();

    const res = await send(bob, "PATCH", "/api/me", { colour: "blue" });

    expect(res.status).toBe(409);
    const body = (await res.json()) as { error: { code: string }; takenColours: string[] };
    expect(errorBodySchema.parse(body).error.code).toBe("colour_taken");
    expect(body.takenColours).toEqual(["blue"]);
    expect(db.prepare("SELECT c.colour FROM names n JOIN names_to_colours nc ON nc.name_id = n.id JOIN colours c ON c.colour_id = nc.colour_id WHERE n.name = 'bob'").pluck().get()).toBeUndefined();
  });

  it("answers 409 name_taken for a name another person has in another case", async () => {
    const { bob } = setupMe();

    const res = await send(bob, "PATCH", "/api/me", { name: "ALICE" });

    expect(res.status).toBe(409);
    expect(await errorCodeOf(res)).toBe("name_taken");
  });

  it.each([
    ["an empty name", { name: "   " }],
    ["a name over 60 characters", { name: "x".repeat(61) }],
    ["an unknown colour", { colour: "mauve" }],
    ["no field", {}],
  ])("answers 400 for %s", async (_label, body) => {
    const { bob } = setupMe();

    const res = await send(bob, "PATCH", "/api/me", body);

    expect(res.status).toBe(400);
    expect(await errorCodeOf(res)).toBe("bad_request");
  });

  it("acts only on the calling device's own name", async () => {
    const { bob, db } = setupMe();

    await send(bob, "PATCH", "/api/me", { name: "Bobby", colour: "teal" });

    expect(db.prepare("SELECT n.name, c.colour FROM names n LEFT JOIN names_to_colours nc ON nc.name_id = n.id LEFT JOIN colours c ON c.colour_id = nc.colour_id ORDER BY n.id").all()).toEqual([
      { name: "alice", colour: "blue" },
      { name: "Bobby", colour: "teal" },
    ]);
  });

  it("refuses a device that is not registered", async () => {
    const { app } = setupMe();

    const res = await send(app as unknown as TestApp, "PATCH", "/api/me", { name: "Eve" });

    expect(res.status).toBe(401);
  });

  it("shows a rename in the admin log as old to new", async () => {
    const { bob, alice } = setupMe();

    await send(bob, "PATCH", "/api/me", { name: "Bobby" });

    const overview = adminOverviewSchema.parse(await (await send(alice, "GET", "/api/admin/overview")).json());
    expect(overview.log[0]).toMatchObject({ actor: "Bobby", action: "name_renamed", target: "bob to Bobby" });
  });
});

describe("serving the web page", () => {
  const scratchDir = fileURLToPath(new URL("../../.scratch/", import.meta.url));
  const pageHtml = "<!doctype html><title>mock calendar page</title>";
  const assetJs = "console.log('mock asset');";
  const marker = "MOCK-SECRET-OUTSIDE-THE-WEB-FOLDER";
  let baseDir: string;
  let webDir: string;
  let secretFile: string;

  beforeAll(() => {
    mkdirSync(scratchDir, { recursive: true });
    baseDir = mkdtempSync(join(scratchDir, "web-hosting-"));
    webDir = join(baseDir, "web");
    secretFile = join(baseDir, "secret.txt");
    mkdirSync(join(webDir, "assets"), { recursive: true });
    writeFileSync(join(webDir, "index.html"), pageHtml);
    writeFileSync(join(webDir, "assets", "app-mock.js"), assetJs);
    writeFileSync(secretFile, marker);
  });

  afterAll(() => {
    rmSync(baseDir, { recursive: true, force: true });
  });

  function setupWithPage() {
    return createApp(openDatabase(":memory:"), { clock, webDir });
  }

  function setupWithPageAsDevice() {
    const db = openDatabase(":memory:");
    return asDevice(createApp(db, { clock, webDir }), registerTestDevice(db));
  }

  it("serves the page at / and answers the api from the same app", async () => {
    const app = setupWithPageAsDevice();
    const page = await app.request("/");
    const added = await send(app, "POST", "/api/events", eventBody({ title: "mock event" }));

    expect(page.status).toBe(200);
    expect(page.headers.get("content-type")).toContain("text/html");
    expect(await page.text()).toBe(pageHtml);
    expect(added.status).toBe(201);
  });

  it("serves a page file with its content type", async () => {
    const res = await setupWithPage().request("/assets/app-mock.js");

    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toContain("javascript");
    expect(await res.text()).toBe(assetJs);
  });

  it.each(["/", "/changes"])("answers 404 for %s when no web page is given", async (path) => {
    const { app } = setup();
    const page = await app.request(path);
    const api = await app.request("/api/change-log");

    expect(page.status).toBe(404);
    expect(api.status).toBe(200);
  });

  it.each(["/changes", "/changes?week=2026-05-04", "/no/such/address"])(
    "returns the page for %s",
    async (path) => {
      const res = await setupWithPage().request(path);

      expect(res.status).toBe(200);
      expect(await res.text()).toBe(pageHtml);
    },
  );

  it.each(["/assets/missing.js", "/assets", "/assets/"])("answers 404 for %s", async (path) => {
    const res = await setupWithPage().request(path);

    expect(res.status).toBe(404);
    expect(await res.text()).not.toContain("mock calendar page");
  });

  it.each(["/footage", "/footage/", "/footage/2026/12/20/cam_20261220065753.mp4", "/footage/no/such/address/x"])(
    "answers 404 JSON, not the page, for the footage address %s, and /changes still returns the page",
    async (path) => {
      const app = setupWithPageAsDevice();
      const footage = await app.request(path);
      const page = await app.request("/changes");

      expect(footage.status).toBe(404);
      expect(errorBodySchema.parse(await footage.json()).error.code).toBe("not_found");
      expect(page.status).toBe(200);
      expect(await page.text()).toBe(pageHtml);
    },
  );

  it.each(["/api", "/api/", "/api/nothing"])("answers %s with the JSON not_found error", async (path) => {
    const res = await setupWithPageAsDevice().request(path);

    expect(res.status).toBe(404);
    expect(errorBodySchema.parse(await res.json()).error.code).toBe("not_found");
  });

  it("answers HEAD on a page address like GET, without a body", async () => {
    const res = await setupWithPage().request("/changes", { method: "HEAD" });

    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toContain("text/html");
    expect(res.headers.get("content-length")).toBe(String(pageHtml.length));
    expect(await res.text()).toBe("");
  });

  it.each(["POST", "PUT", "PATCH", "DELETE", "OPTIONS"])(
    "does not return the page for %s outside /api",
    async (method) => {
      const app = setupWithPage();
      for (const path of ["/", "/changes", "/assets/app-mock.js"]) {
        const res = await app.request(path, { method });

        expect(res.status).toBe(404);
        expect(errorBodySchema.parse(await res.json()).error.code).toBe("not_found");
      }
    },
  );

  describe("path climbing", () => {
    let server: ServerType;
    let port: number;

    beforeAll(async () => {
      server = serve({ fetch: setupWithPage().fetch, port: 0, hostname: "127.0.0.1" });
      await new Promise((done) => server.once("listening", done));
      port = (server.address() as AddressInfo).port;
    });

    afterAll(async () => {
      await new Promise((done) => server.close(done));
    });

    /** Sends the path exactly as written; fetch and `app.request` would resolve `..` first. */
    function getRaw(path: string): Promise<string> {
      return new Promise((done, fail) => {
        const req = request({ host: "127.0.0.1", port, path }, (res) => {
          let body = "";
          res.setEncoding("utf8");
          res.on("data", (chunk: string) => (body += chunk));
          res.on("end", () => done(body));
        });
        req.on("error", fail);
        req.end();
      });
    }

    it("returns a page file for its plain path", async () => {
      expect(await getRaw("/assets/app-mock.js")).toBe(assetJs);
    });

    it.each([
      "/../secret.txt",
      "/assets/../../secret.txt",
      "/%2e%2e/secret.txt",
      "/.%2E/secret.txt",
      "/assets/%2e%2e/%2e%2e/secret.txt",
      "/..%2fsecret.txt",
      "/%2e%2e%2Fsecret.txt",
      "/assets/..%2f..%2fsecret.txt",
      "/..\\secret.txt",
      "/..%5csecret.txt",
      "/%2e%2e%5Csecret.txt",
      "/assets/..%5c..%5csecret.txt",
      "//../secret.txt",
      "/%252e%252e%252fsecret.txt",
      "/..%20/secret.txt",
      "/..%00/secret.txt",
    ])("returns no file from outside the web folder for %s", async (path) => {
      expect(await getRaw(path)).not.toContain(marker);
    });

    it("returns no file named by its absolute path", async () => {
      const path = `/${encodeURI(secretFile.replaceAll("\\", "/"))}`;

      expect(await getRaw(path)).not.toContain(marker);
    });
  });
});
