import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createEvent, deleteEvent, listChangeLog, listEvents, updateEvent } from "./client";
import { ApiError } from "./errors";
import { createMockServer, type MockServer } from "./mockServer";

const RANGE = { from: "2030-01-01T00:00:00.000Z", to: "2030-12-31T23:59:59.000Z" };
const fields = {
  title: "Dentist",
  category: "personal",
  start: "2030-05-02T14:00:00.000Z",
  end: "2030-05-02T15:00:00.000Z",
  allDay: false,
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
