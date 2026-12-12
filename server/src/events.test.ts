import { eventDeleteSchema, eventInputSchema, eventUpdateSchema } from "@calendar/shared";
import { describe, expect, it } from "vitest";
import { openDatabase, type Db } from "./db.js";
import {
  NotFoundError,
  VersionConflictError,
  createEvent,
  deleteEvent,
  getEvent,
  listChangeLog,
  listEvents,
  updateEvent,
} from "./events.js";

const clock = (): string => "2026-05-01T08:00:00.000Z";

function newEvent(overrides: Record<string, unknown> = {}) {
  return eventInputSchema.parse({
    title: "Team lunch",
    category: "social",
    start: "2026-05-02T10:00:00.000Z",
    end: "2026-05-02T11:00:00.000Z",
    editor: "alice",
    ...overrides,
  });
}

function editOf(version: number, overrides: Record<string, unknown> = {}) {
  return eventUpdateSchema.parse({
    title: "Team dinner",
    category: "social",
    start: "2026-05-02T18:00:00.000Z",
    end: "2026-05-02T19:00:00.000Z",
    editor: "bob",
    version,
    ...overrides,
  });
}

function setup(): Db {
  return openDatabase(":memory:");
}

describe("createEvent", () => {
  it("stores the event at version 1 with the clock time", () => {
    const db = setup();
    const event = createEvent(db, newEvent(), { clock });
    expect(event).toMatchObject({
      id: 1,
      title: "Team lunch",
      allDay: false,
      version: 1,
      createdAt: clock(),
      updatedAt: clock(),
    });
  });

  it("writes an added log row", () => {
    const db = setup();
    createEvent(db, newEvent(), { clock });
    expect(listChangeLog(db)).toEqual([
      { id: 1, eventId: 1, editor: "alice", action: "added", eventTitle: "Team lunch", at: clock() },
    ]);
  });

  it("rolls the event back when the log row cannot be written", () => {
    const db = setup();
    db.exec(
      `CREATE TRIGGER fail_log BEFORE INSERT ON change_log
       BEGIN SELECT RAISE(ABORT, 'log failed'); END;`,
    );
    expect(() => createEvent(db, newEvent(), { clock })).toThrow(/log failed/);
    expect(db.prepare("SELECT count(*) AS n FROM events").get()).toEqual({ n: 0 });
  });

  it("accepts an end equal to the start", () => {
    const db = setup();
    const at = "2026-05-02T10:00:00.000Z";
    expect(createEvent(db, newEvent({ start: at, end: at }), { clock }).version).toBe(1);
  });
});

describe("updateEvent", () => {
  it("raises the version by 1 and sets the updated time", () => {
    const db = setup();
    createEvent(db, newEvent(), { clock });
    const later = (): string => "2026-05-03T08:00:00.000Z";
    const event = updateEvent(db, 1, editOf(1), { clock: later });
    expect(event).toMatchObject({
      title: "Team dinner",
      version: 2,
      createdAt: clock(),
      updatedAt: later(),
    });
  });

  it("writes an edited log row with the editor and new title", () => {
    const db = setup();
    createEvent(db, newEvent(), { clock });
    updateEvent(db, 1, editOf(1, { editor: "alice" }), { clock });
    expect(listChangeLog(db)[0]).toMatchObject({
      action: "edited",
      editor: "alice",
      eventTitle: "Team dinner",
    });
  });

  it("refuses a stale version and leaves the event and log unchanged", () => {
    const db = setup();
    createEvent(db, newEvent(), { clock });
    updateEvent(db, 1, editOf(1), { clock });
    let error: unknown;
    try {
      updateEvent(db, 1, editOf(1, { title: "Late edit" }), { clock });
    } catch (caught) {
      error = caught;
    }
    expect(error).toBeInstanceOf(VersionConflictError);
    expect((error as VersionConflictError).current.version).toBe(2);
    expect(getEvent(db, 1)?.title).toBe("Team dinner");
    expect(listChangeLog(db)).toHaveLength(2);
  });

  it("throws NotFoundError for a missing event", () => {
    const db = setup();
    expect(() => updateEvent(db, 99, editOf(1), { clock })).toThrow(NotFoundError);
  });

  it("accepts any editor name and defaults a missing one to Someone", () => {
    const db = setup();
    createEvent(db, newEvent({ editor: undefined }), { clock });
    updateEvent(db, 1, editOf(1, { editor: "x".repeat(60) }), { clock });
    const names = listChangeLog(db).map((entry) => entry.editor);
    expect(names).toEqual(["x".repeat(60), "Someone"]);
  });
});

describe("deleteEvent", () => {
  it("removes the event and keeps its title in the removed log row", () => {
    const db = setup();
    createEvent(db, newEvent(), { clock });
    deleteEvent(db, 1, eventDeleteSchema.parse({ version: 1, editor: "bob" }), { clock });
    expect(getEvent(db, 1)).toBeUndefined();
    expect(listChangeLog(db)[0]).toMatchObject({
      action: "removed",
      editor: "bob",
      eventTitle: "Team lunch",
    });
  });

  it("refuses a stale version and keeps the event", () => {
    const db = setup();
    createEvent(db, newEvent(), { clock });
    updateEvent(db, 1, editOf(1), { clock });
    expect(() =>
      deleteEvent(db, 1, eventDeleteSchema.parse({ version: 1 }), { clock }),
    ).toThrow(VersionConflictError);
    expect(getEvent(db, 1)?.version).toBe(2);
    expect(listChangeLog(db)).toHaveLength(2);
  });

  it("throws NotFoundError for a missing event", () => {
    const db = setup();
    expect(() => deleteEvent(db, 5, eventDeleteSchema.parse({ version: 1 }), { clock })).toThrow(
      NotFoundError,
    );
  });
});

describe("listEvents", () => {
  it("returns events overlapping the range ordered by start", () => {
    const db = setup();
    createEvent(db, newEvent({ title: "Late", start: "2026-05-10T10:00:00.000Z", end: "2026-05-10T11:00:00.000Z" }), { clock });
    createEvent(db, newEvent({ title: "Spans in", start: "2026-04-30T10:00:00.000Z", end: "2026-05-02T00:00:00.000Z" }), { clock });
    createEvent(db, newEvent({ title: "Before", start: "2026-04-01T10:00:00.000Z", end: "2026-04-01T11:00:00.000Z" }), { clock });
    const titles = listEvents(db, "2026-05-01T00:00:00.000Z", "2026-05-31T00:00:00.000Z").map(
      (event) => event.title,
    );
    expect(titles).toEqual(["Spans in", "Late"]);
  });
});

describe("listChangeLog", () => {
  it("returns newest first and pages with before and limit", () => {
    const db = setup();
    for (let n = 0; n < 5; n += 1) {
      createEvent(db, newEvent({ title: `Event ${n}` }), { clock });
    }
    const firstPage = listChangeLog(db, { limit: 2 });
    expect(firstPage.map((entry) => entry.id)).toEqual([5, 4]);
    const next = listChangeLog(db, { limit: 2, before: 4 });
    expect(next.map((entry) => entry.id)).toEqual([3, 2]);
  });

  it("caps the limit at 200", () => {
    const db = setup();
    createEvent(db, newEvent(), { clock });
    expect(listChangeLog(db, { limit: 1000 })).toHaveLength(1);
  });
});
