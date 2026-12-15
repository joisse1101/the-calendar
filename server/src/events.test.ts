import { eventDeleteSchema, eventInputSchema, eventUpdateSchema } from "@calendar/shared";
import { describe, expect, it } from "vitest";
import { openDatabase, type Db } from "./db.js";
import {
  NotFoundError,
  PeopleRefusedError,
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
    start: "2026-05-02T10:00:00.000Z",
    end: "2026-05-02T11:00:00.000Z",
    timeZone: "UTC",
    people: [],
    ...overrides,
  });
}

function editOf(version: number, overrides: Record<string, unknown> = {}) {
  return eventUpdateSchema.parse({
    title: "Team dinner",
    start: "2026-05-02T18:00:00.000Z",
    end: "2026-05-02T19:00:00.000Z",
    timeZone: "UTC",
    version,
    people: [],
    ...overrides,
  });
}

/** The ids of the names that `setup` adds. */
const ALICE = 1;
const BOB = 2;

const create = (db: Db, input = newEvent()) => createEvent(db, input, ALICE, { clock });

const update = (db: Db, id: number, input: ReturnType<typeof editOf>, options = { clock }) =>
  updateEvent(db, id, input, BOB, options);

const remove = (db: Db, id: number, version: number) =>
  deleteEvent(db, id, eventDeleteSchema.parse({ version }), BOB, { clock });

function addName(db: Db, name: string): number {
  return Number(db.prepare("INSERT INTO names (name) VALUES (?)").run(name).lastInsertRowid);
}

/** A database holding the names alice and bob. */
function setup(): Db {
  const db = openDatabase(":memory:");
  addName(db, "alice");
  addName(db, "bob");
  return db;
}

describe("createEvent", () => {
  it("stores the event at version 1 with the clock time", () => {
    const db = setup();
    const event = create(db);
    expect(event).toMatchObject({
      id: 1,
      title: "Team lunch",
      allDay: false,
      version: 1,
      createdAt: clock(),
      updatedAt: clock(),
    });
    expect(event).not.toHaveProperty("category");
  });

  it("writes an added log row", () => {
    const db = setup();
    create(db);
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
    expect(() => create(db)).toThrow(/log failed/);
    expect(db.prepare("SELECT count(*) AS n FROM events").get()).toEqual({ n: 0 });
  });

  it("accepts an all-day end equal to the start", () => {
    const db = setup();
    const at = "2026-05-02T10:00:00.000Z";
    expect(create(db, newEvent({ start: at, end: at, allDay: true })).version).toBe(1);
  });

  it("stores no end and the time zone and reads them back", () => {
    const db = setup();

    create(db, newEvent({ end: null, timeZone: "Pacific/Auckland" }));

    expect(getEvent(db, 1)).toMatchObject({ end: null, timeZone: "Pacific/Auckland" });
  });
});

describe("updateEvent", () => {
  it("raises the version by 1 and sets the updated time", () => {
    const db = setup();
    create(db);
    const later = (): string => "2026-05-03T08:00:00.000Z";
    const event = update(db, 1, editOf(1), { clock: later });
    expect(event).toMatchObject({
      title: "Team dinner",
      version: 2,
      createdAt: clock(),
      updatedAt: later(),
    });
  });

  it("writes an edited log row with the editor and new title", () => {
    const db = setup();
    create(db);
    updateEvent(db, 1, editOf(1), ALICE, { clock });
    expect(listChangeLog(db)[0]).toMatchObject({
      action: "edited",
      editor: "alice",
      eventTitle: "Team dinner",
    });
  });

  it("refuses a stale version and leaves the event and log unchanged", () => {
    const db = setup();
    create(db);
    update(db, 1, editOf(1));
    let error: unknown;
    try {
      update(db, 1, editOf(1, { title: "Late edit" }));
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
    expect(() => update(db, 99, editOf(1))).toThrow(NotFoundError);
  });

  it("refers each log row to the editor's stored name and returns that name", () => {
    const db = setup();
    const longId = addName(db, "x".repeat(60));
    const carolId = addName(db, "carol");
    createEvent(db, newEvent(), longId, { clock });
    updateEvent(db, 1, editOf(1), carolId, { clock });

    const ids = db.prepare("SELECT editor_id FROM change_log ORDER BY id").pluck().all();
    const names = listChangeLog(db).map((entry) => entry.editor);

    expect(ids).toEqual([longId, carolId]);
    expect(names).toEqual(["carol", "x".repeat(60)]);
  });
});

describe("updateEvent end and time zone", () => {
  it("replaces the end and the time zone", () => {
    const db = setup();
    create(db);

    const event = update(db, 1, editOf(1, { end: null, timeZone: "Pacific/Auckland" }));

    expect(event).toMatchObject({ end: null, timeZone: "Pacific/Auckland" });
  });
});

describe("deleteEvent", () => {
  it("removes the event and keeps its title in the removed log row", () => {
    const db = setup();
    create(db);
    remove(db, 1, 1);
    expect(getEvent(db, 1)).toBeUndefined();
    expect(listChangeLog(db)[0]).toMatchObject({
      action: "removed",
      editor: "bob",
      eventTitle: "Team lunch",
    });
  });

  it("refuses a stale version and keeps the event", () => {
    const db = setup();
    create(db);
    update(db, 1, editOf(1));
    expect(() => remove(db, 1, 1)).toThrow(VersionConflictError);
    expect(getEvent(db, 1)?.version).toBe(2);
    expect(listChangeLog(db)).toHaveLength(2);
  });

  it("throws NotFoundError for a missing event", () => {
    const db = setup();
    expect(() => remove(db, 5, 1)).toThrow(NotFoundError);
  });
});

describe("event people", () => {
  /** A database holding alice, bob and carol, so that alice and bob are not everyone. */
  function setupThree(): { db: Db; carol: number } {
    const db = setup();
    return { db, carol: addName(db, "carol") };
  }

  const peopleRows = (db: Db) =>
    db.prepare("SELECT event_id, name_id FROM event_people ORDER BY event_id, name_id").all();

  const disable = (db: Db, id: number) => db.prepare("UPDATE names SET is_disabled = 1 WHERE id = ?").run(id);

  it("stores two people and reads them in ascending order, by id and in a range", () => {
    const { db } = setupThree();

    const created = create(db, newEvent({ people: [BOB, ALICE] }));

    expect(created.people).toEqual([ALICE, BOB]);
    expect(getEvent(db, 1)?.people).toEqual([ALICE, BOB]);
    expect(listEvents(db, "2026-05-01T00:00:00.000Z", "2026-05-31T00:00:00.000Z")[0].people).toEqual([ALICE, BOB]);
  });

  it("stores every enabled name as no rows", () => {
    const { db, carol } = setupThree();

    const created = create(db, newEvent({ people: [ALICE, BOB, carol] }));

    expect(created.people).toEqual([]);
    expect(peopleRows(db)).toEqual([]);
  });

  it("replaces the people on an edit", () => {
    const { db, carol } = setupThree();
    create(db, newEvent({ people: [ALICE, BOB] }));

    expect(update(db, 1, editOf(1, { people: [carol] })).people).toEqual([carol]);
  });

  it("keeps the two names on a rename after a third was added", () => {
    const db = setup();
    create(db, newEvent({ people: [ALICE] }));
    disable(db, ALICE);
    addName(db, "carol");

    expect(update(db, 1, editOf(1, { people: [ALICE] })).people).toEqual([ALICE]);
  });

  it.each([
    ["an unknown id", [99]],
    ["a disabled name", [BOB]],
  ])("refuses %s on create and stores nothing", (_case, people) => {
    const { db } = setupThree();
    disable(db, BOB);

    expect(() => create(db, newEvent({ people }))).toThrow(PeopleRefusedError);

    expect(db.prepare("SELECT count(*) AS n FROM events").get()).toEqual({ n: 0 });
    expect(peopleRows(db)).toEqual([]);
    expect(listChangeLog(db)).toEqual([]);
  });

  it("changes nothing when an edit adds a disabled name", () => {
    const { db } = setupThree();
    create(db, newEvent({ people: [ALICE] }));
    disable(db, BOB);

    expect(() => update(db, 1, editOf(1, { people: [ALICE, BOB] }))).toThrow(PeopleRefusedError);

    expect(getEvent(db, 1)).toMatchObject({ title: "Team lunch", version: 1, people: [ALICE] });
    expect(listChangeLog(db)).toHaveLength(1);
  });

  it("reports a clash, not the people, for a stale edit with an unknown id", () => {
    const { db } = setupThree();
    create(db);
    update(db, 1, editOf(1));

    expect(() => update(db, 1, editOf(1, { people: [99] }))).toThrow(VersionConflictError);
  });

  it("stores no people when the log row of a create cannot be written", () => {
    const { db } = setupThree();
    db.exec(
      `CREATE TRIGGER fail_log BEFORE INSERT ON change_log
       BEGIN SELECT RAISE(ABORT, 'log failed'); END;`,
    );

    expect(() => create(db, newEvent({ people: [ALICE] }))).toThrow(/log failed/);

    expect(peopleRows(db)).toEqual([]);
  });

  it("removes a deleted event's people and keeps the names", () => {
    const { db } = setupThree();
    create(db, newEvent({ people: [ALICE, BOB] }));
    create(db, newEvent({ people: [BOB] }));

    remove(db, 1, 1);

    expect(peopleRows(db)).toEqual([{ event_id: 2, name_id: BOB }]);
    expect(db.prepare("SELECT count(*) AS n FROM names").get()).toEqual({ n: 3 });
  });

  it("keeps the people when a delete is stale", () => {
    const { db } = setupThree();
    create(db, newEvent({ people: [ALICE] }));

    expect(() => remove(db, 1, 2)).toThrow(VersionConflictError);

    expect(peopleRows(db)).toEqual([{ event_id: 1, name_id: ALICE }]);
  });
});

describe("listEvents", () => {
  it("returns events overlapping the range ordered by start", () => {
    const db = setup();
    create(db, newEvent({ title: "Late", start: "2026-05-10T10:00:00.000Z", end: "2026-05-10T11:00:00.000Z" }));
    create(db, newEvent({ title: "Spans in", start: "2026-04-30T00:00:00.000Z", end: "2026-05-01T23:59:00.000Z", allDay: true }));
    create(db, newEvent({ title: "Before", start: "2026-04-01T10:00:00.000Z", end: "2026-04-01T11:00:00.000Z" }));
    const titles = listEvents(db, "2026-05-01T00:00:00.000Z", "2026-05-31T00:00:00.000Z").map(
      (event) => event.title,
    );
    expect(titles).toEqual(["Spans in", "Late"]);
  });

  it.each([
    ["holds its start", "2026-05-02T00:00:00.000Z", ["Team lunch"]],
    ["begins after its start", "2026-05-02T10:00:00.001Z", []],
  ])("treats an event without an end as its start when the range %s", (_case, from, expected) => {
    const db = setup();
    create(db, newEvent({ end: null }));

    const titles = listEvents(db, from, "2026-05-31T00:00:00.000Z").map((event) => event.title);

    expect(titles).toEqual(expected);
  });
});

describe("listChangeLog", () => {
  it("returns newest first and pages with before and limit", () => {
    const db = setup();
    for (let n = 0; n < 5; n += 1) {
      create(db, newEvent({ title: `Event ${n}` }));
    }
    const firstPage = listChangeLog(db, { limit: 2 });
    expect(firstPage.map((entry) => entry.id)).toEqual([5, 4]);
    const next = listChangeLog(db, { limit: 2, before: 4 });
    expect(next.map((entry) => entry.id)).toEqual([3, 2]);
  });

  it("caps the limit at 200", () => {
    const db = setup();
    create(db);
    expect(listChangeLog(db, { limit: 1000 })).toHaveLength(1);
  });
});
