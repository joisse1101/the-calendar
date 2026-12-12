import { errorBodySchema } from "@calendar/shared";
import { serve, type ServerType } from "@hono/node-server";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { request } from "node:http";
import type { AddressInfo } from "node:net";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { createApp } from "./app.js";
import { openDatabase } from "./db.js";

const clock = (): string => "2026-05-01T08:00:00.000Z";

function setup() {
  const db = openDatabase(":memory:");
  return { db, app: createApp(db, { clock }) };
}

function eventBody(overrides: Record<string, unknown> = {}) {
  return {
    title: "Team lunch",
    category: "social",
    start: "2026-05-02T10:00:00.000Z",
    end: "2026-05-02T11:00:00.000Z",
    editor: "alice",
    ...overrides,
  };
}

function send(app: ReturnType<typeof createApp>, method: string, path: string, body?: unknown) {
  return app.request(path, {
    method,
    headers: { "content-type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}

async function create(app: ReturnType<typeof createApp>, overrides: Record<string, unknown> = {}) {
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
    expect(log.entries.map((e) => e.action)).toEqual(["added"]);
  });

  it("returns 400 naming title when the title is missing and stores nothing", async () => {
    const { app, db } = setup();
    const res = await send(app, "POST", "/api/events", eventBody({ title: undefined }));
    const body = errorBodySchema.parse(await res.json());

    expect(res.status).toBe(400);
    expect(body.error.message).toContain("title");
    expect(db.prepare("SELECT COUNT(*) AS n FROM events").get()).toEqual({ n: 0 });
  });

  it("returns 400 naming end when end is before start", async () => {
    const { app } = setup();
    const res = await send(app, "POST", "/api/events", eventBody({ end: "2026-05-02T09:00:00.000Z" }));

    expect(res.status).toBe(400);
    expect(errorBodySchema.parse(await res.json()).error.message).toContain("end");
  });

  it("returns 400 for malformed JSON", async () => {
    const { app } = setup();
    const res = await app.request("/api/events", { method: "POST", body: "{not json" });

    expect(res.status).toBe(400);
    expect(errorBodySchema.parse(await res.json()).error.code).toBe("bad_request");
  });
});

describe("PUT /api/events/:id", () => {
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
    const res = await send(app, "DELETE", `/api/events/${created.id}`, { version: 1, editor: "bob" });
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
    const res = await send(app, "DELETE", `/api/events/${created.id}`, { version: 5, editor: "bob" });
    const after = await app.request(`/api/events/${created.id}`);

    expect(res.status).toBe(409);
    expect(after.status).toBe(200);
  });
});

describe("GET /api/change-log", () => {
  it("returns entries newest first", async () => {
    const { app } = setup();
    const created = await create(app, { title: "One" });
    await send(app, "PUT", `/api/events/${created.id}`, eventBody({ title: "Two", version: 1 }));
    await send(app, "DELETE", `/api/events/${created.id}`, { version: 2, editor: "bob" });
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
    .prepare("SELECT editor, action, event_title AS title FROM change_log ORDER BY id")
    .all() as { editor: string; action: string; title: string }[];
}

describe("editor name in the change log", () => {
  it("stores the name in change_log.editor on a write (1.1)", async () => {
    const { db, app } = setup();
    await create(app, { editor: "alice" });
    expect(logRows(db)).toEqual([{ editor: "alice", action: "added", title: "Team lunch" }]);
  });

  it("validates the name: valid, padded, missing, empty and too long (1.2)", async () => {
    const { db, app } = setup();
    expect((await send(app, "POST", "/api/events", eventBody({ editor: "carol" }))).status).toBe(201);
    expect((await send(app, "POST", "/api/events", eventBody({ editor: "  bob  " }))).status).toBe(201);
    expect((await send(app, "POST", "/api/events", eventBody({ editor: undefined }))).status).toBe(201);
    expect(logRows(db).map((r) => r.editor)).toEqual(["carol", "bob", "Someone"]);

    for (const editor of ["", "   ", "x".repeat(61)]) {
      const res = await send(app, "POST", "/api/events", eventBody({ editor }));
      expect(res.status).toBe(400);
      const body = (await res.json()) as { error: { message: string } };
      expect(body.error.message).toContain("editor");
    }
    const ok = await send(app, "POST", "/api/events", eventBody({ editor: "x".repeat(60) }));
    expect(ok.status).toBe(201);
    expect(logRows(db)).toHaveLength(4);
    expect((await app.request("/api/events?from=2026-05-01T00:00:00.000Z&to=2026-05-31T00:00:00.000Z")).status).toBe(200);
  });

  it("rejects a bad name on edit and delete and changes nothing (1.2)", async () => {
    const { db, app } = setup();
    const created = await create(app);
    const bad = "x".repeat(61);
    const put = await send(app, "PUT", `/api/events/${created.id}`, eventBody({ title: "New", version: 1, editor: bad }));
    const del = await send(app, "DELETE", `/api/events/${created.id}`, { version: 1, editor: "" });
    expect([put.status, del.status]).toEqual([400, 400]);
    expect(logRows(db)).toHaveLength(1);
    expect(((await (await app.request(`/api/events/${created.id}`)).json()) as { title: string }).title).toBe("Team lunch");
  });

  it("adds one entry per write with editor, action and title, and none for a failed write (1.3)", async () => {
    const { db, app } = setup();
    const created = await create(app, { editor: "alice" });
    await send(app, "PUT", `/api/events/${created.id}`, eventBody({ title: "Team dinner", version: 1, editor: "bob" }));
    await send(app, "DELETE", `/api/events/${created.id}`, { version: 2, editor: "carol" });
    expect(logRows(db)).toEqual([
      { editor: "alice", action: "added", title: "Team lunch" },
      { editor: "bob", action: "edited", title: "Team dinner" },
      { editor: "carol", action: "removed", title: "Team dinner" },
    ]);

    const other = await create(app, { editor: "alice" });
    const before = logRows(db).length;
    const stale = await send(app, "PUT", `/api/events/${other.id}`, eventBody({ version: 9 }));
    const missing = await send(app, "PUT", "/api/events/999", eventBody({ version: 1 }));
    const staleDel = await send(app, "DELETE", `/api/events/${other.id}`, { version: 9, editor: "bob" });
    expect([stale.status, missing.status, staleDel.status]).toEqual([409, 404, 409]);
    expect(logRows(db)).toHaveLength(before);
  });

  it("returns editor, action, title and time, later write first (1.4)", async () => {
    const { app } = setup();
    const created = await create(app, { title: "One", editor: "alice" });
    await send(app, "PUT", `/api/events/${created.id}`, eventBody({ title: "Two", version: 1, editor: "bob" }));
    const body = (await (await app.request("/api/change-log")).json()) as {
      entries: Record<string, unknown>[];
    };
    expect(body.entries).toHaveLength(2);
    expect(body.entries[0]).toMatchObject({
      editor: "bob",
      action: "edited",
      eventTitle: "Two",
      at: "2026-05-01T08:00:00.000Z",
    });
    expect(body.entries[1]).toMatchObject({ editor: "alice", action: "added", eventTitle: "One" });
  });

  it("lets one name edit an event added by another name (1.4)", async () => {
    const { app } = setup();
    const created = await create(app, { editor: "alice" });
    const res = await send(app, "PUT", `/api/events/${created.id}`, eventBody({ title: "Changed", version: 1, editor: "carol" }));
    expect(res.status).toBe(200);
    const del = await send(app, "DELETE", `/api/events/${created.id}`, { version: 2, editor: "bob" });
    expect(del.status).toBe(204);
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

  it("serves the page at / and answers the api from the same app", async () => {
    const app = setupWithPage();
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

  it.each(["/api", "/api/", "/api/nothing"])("answers %s with the JSON not_found error", async (path) => {
    const res = await setupWithPage().request(path);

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
