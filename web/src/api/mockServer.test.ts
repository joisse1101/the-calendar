import { describe, expect, it } from "vitest";
import { createMockServer } from "./mockServer";

const JSON_HEADERS = { "Content-Type": "application/json" };
const RANGE = "from=2030-01-01T00:00:00.000Z&to=2030-12-31T23:59:59.000Z";

const standup = {
  title: "Standup",
  category: "work",
  start: "2030-03-04T09:00:00.000Z",
  end: "2030-03-04T09:15:00.000Z",
};

function put(version: number): RequestInit {
  return {
    method: "PUT",
    headers: JSON_HEADERS,
    body: JSON.stringify({ ...standup, title: "Renamed", allDay: false, editor: "alice", version }),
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
      body: JSON.stringify({ ...standup, allDay: false, editor: "bob" }),
    });

    expect(created.status).toBe(201);
    const listed = await (await server.fetch(`/api/events?${RANGE}`)).json();
    expect(listed.events).toHaveLength(1);
    expect(listed.events[0].version).toBe(1);
    expect(server.writes()).toEqual([{ action: "added", eventId: 1, editor: "bob" }]);
  });

  it("deletes with the current version and rejects a stale one with 409", async () => {
    const server = createMockServer([standup]);
    const del = (version: number): RequestInit => ({
      method: "DELETE",
      headers: JSON_HEADERS,
      body: JSON.stringify({ version, editor: "alice" }),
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
      body: JSON.stringify({ ...standup, allDay: false, editor: "alice" }),
    });
    const event = (await created.json()) as { id: number };
    await server.fetch(`/api/events/${event.id}`, put(1));
    await server.fetch(`/api/events/${event.id}`, {
      method: "DELETE",
      headers: JSON_HEADERS,
      body: JSON.stringify({ version: 2, editor: "bob" }),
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
