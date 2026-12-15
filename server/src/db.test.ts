import { COLOUR_IDS } from "@calendar/shared";
import Database from "better-sqlite3";
import { describe, expect, it } from "vitest";
import { MIGRATIONS, applySchema, getSchemaVersion, openDatabase } from "./db.js";
import { getEvent, listChangeLog } from "./events.js";
import { UpgradeBlockedError } from "./upgradeToIds.js";

function insertEvent(db: ReturnType<typeof openDatabase>, start: string, end: string): void {
  db.prepare(
    `INSERT INTO events (title, start, end, created_at, updated_at)
     VALUES ('Team lunch', ?, ?, ?, ?)`,
  ).run(start, end, start, start);
}

/** For a database older than the step that drops the category column. */
function insertEventWithCategory(db: ReturnType<typeof openDatabase>): void {
  db.prepare(
    `INSERT INTO events (title, category, start, end, created_at, updated_at)
     VALUES ('Team lunch', 'social', '2026-05-02T10:00:00.000Z', '2026-05-02T12:00:00.000Z',
             '2026-05-01T08:00:00.000Z', '2026-05-01T08:00:00.000Z')`,
  ).run();
}

/** The event columns that every schema version has. */
const KEPT_EVENT_COLUMNS = "id, title, start, end, all_day, version, created_at, updated_at";

/** The change-log columns from the step that gave it ids, up to the one for repeats. */
const KEPT_LOG_COLUMNS = "id, event_id, editor_id, action, event_title, at";

describe("openDatabase", () => {
  it("creates the events and change_log tables", () => {
    const db = openDatabase(":memory:");
    const tables = db
      .prepare("SELECT name FROM sqlite_master WHERE type = 'table'")
      .all() as { name: string }[];
    const names = tables.map((table) => table.name);
    expect(names).toContain("events");
    expect(names).toContain("change_log");
  });

  it("rejects an event whose end is before its start", () => {
    const db = openDatabase(":memory:");
    expect(() => insertEvent(db, "2026-05-02T10:00:00.000Z", "2026-05-02T09:00:00.000Z")).toThrow(
      /CHECK/,
    );
    expect(db.prepare("SELECT count(*) AS n FROM events").get()).toEqual({ n: 0 });
  });

  it("accepts an event whose end equals its start", () => {
    const db = openDatabase(":memory:");
    expect(() => insertEvent(db, "2026-05-02T10:00:00.000Z", "2026-05-02T10:00:00.000Z")).not.toThrow();
  });

  it("records the schema version and does not reapply it", () => {
    const db = openDatabase(":memory:");
    expect(getSchemaVersion(db)).toBe(9);
    expect(() => applySchema(db)).not.toThrow();
    expect(getSchemaVersion(db)).toBe(9);
  });

  it("keeps events and log rows when it upgrades a step 1 database", () => {
    const db = new Database(":memory:");
    db.exec(MIGRATIONS[0]);
    db.pragma("user_version = 1");
    insertEventWithCategory(db);
    db.prepare(
      `INSERT INTO change_log (event_id, editor, action, event_title, at)
       VALUES (1, 'alice', 'added', 'Team lunch', '2026-05-01T08:00:00.000Z')`,
    ).run();
    const readEvents = () => db.prepare(`SELECT ${KEPT_EVENT_COLUMNS} FROM events`).all();
    const eventsBefore = readEvents();
    const logBefore = db.prepare("SELECT * FROM change_log").all();

    applySchema(db);

    expect(getSchemaVersion(db)).toBe(9);
    expect(readEvents()).toEqual(eventsBefore);
    const logAfter = db
      .prepare(
        `SELECT c.id, c.event_id, n.name AS editor, c.action, c.event_title, c.at
         FROM change_log c JOIN names n ON n.id = c.editor_id`,
      )
      .all();
    expect(logAfter).toEqual(logBefore);
    expect(db.prepare("SELECT name, is_disabled FROM names").all()).toEqual([
      { name: "alice", is_disabled: 1 },
    ]);
    expect(db.prepare("SELECT count(*) AS n FROM devices").get()).toEqual({ n: 0 });
  });

  it("drops only the category when it upgrades a database from before the category step", () => {
    const db = new Database(":memory:");
    applySchema(db, MIGRATIONS.slice(0, 3));
    insertEventWithCategory(db);
    db.exec(`
      INSERT INTO names (name) VALUES ('alice');
      INSERT INTO devices (token_hash, name_id, label) VALUES ('mock-hash', 1, 'Phone');
      INSERT INTO change_log (event_id, editor_id, action, event_title, at)
      VALUES (1, 1, 'added', 'Team lunch', '2026-05-01T08:00:00.000Z');
    `);
    const readKept = () => ({
      events: db.prepare(`SELECT ${KEPT_EVENT_COLUMNS} FROM events`).all(),
      log: db.prepare(`SELECT ${KEPT_LOG_COLUMNS} FROM change_log`).all(),
      names: db.prepare("SELECT id, name, is_admin, is_disabled, created_at FROM names").all(),
      devices: db.prepare("SELECT * FROM devices").all(),
    });
    const before = readKept();

    applySchema(db);

    expect(readKept()).toEqual(before);
    const columns = db.prepare("SELECT name FROM pragma_table_info('events')").pluck().all();
    expect(columns.join(", ")).toBe(
      `${KEPT_EVENT_COLUMNS}, time_zone, repeat_rule, updated_by, local_start, local_end`,
    );
  });

  it("reads existing events as Everyone when it adds the people table", () => {
    const db = new Database(":memory:");
    applySchema(db, MIGRATIONS.slice(0, 3));
    insertEventWithCategory(db);

    applySchema(db);

    expect(getEvent(db, 1)?.people).toEqual([]);
    expect(db.prepare("SELECT count(*) AS n FROM event_people").get()).toEqual({ n: 0 });
  });

  it("stops at step 2 when a stored row cannot be converted", () => {
    const db = new Database(":memory:");
    applySchema(db, MIGRATIONS.slice(0, 2));
    db.prepare(
      `INSERT INTO admin_log (actor, action, target, at)
       VALUES ('carol', 'name_added', 'carol', '2026-05-01T08:00:00.000Z')`,
    ).run();

    expect(() => applySchema(db)).toThrow(UpgradeBlockedError);

    expect(getSchemaVersion(db)).toBe(2);
    expect(db.prepare("SELECT actor FROM admin_log").pluck().all()).toEqual(["carol"]);
  });

  it("leaves the data and the version unchanged when a function step throws", () => {
    const db = openDatabase(":memory:");
    insertEvent(db, "2026-05-02T10:00:00.000Z", "2026-05-02T11:00:00.000Z");
    const readState = () => ({
      version: getSchemaVersion(db),
      events: db.prepare("SELECT * FROM events").all(),
      tables: db.prepare("SELECT name, sql FROM sqlite_master ORDER BY name").all(),
    });
    const before = readState();
    const failingStep = (database: ReturnType<typeof openDatabase>): void => {
      database.exec("DELETE FROM events; CREATE TABLE half_done (id INTEGER);");
      throw new Error("mock failure");
    };

    expect(() => applySchema(db, [...MIGRATIONS, failingStep])).toThrow("mock failure");

    expect(readState()).toEqual(before);
  });
});

describe("upgrade to optional ends", () => {
  type OpenDb = ReturnType<typeof openDatabase>;

  /** The steps a database had before this upgrade. */
  const PREVIOUS_STEPS = MIGRATIONS.slice(0, 5);

  /** A database at the previous schema version, holding the names alice and bob. */
  function setupPrevious(): OpenDb {
    const db = new Database(":memory:");
    applySchema(db, PREVIOUS_STEPS);
    db.exec("INSERT INTO names (name) VALUES ('alice'), ('bob')");
    return db;
  }

  function addEvent(db: OpenDb, start: string, end: string, isAllDay = false): number {
    const result = db
      .prepare(
        `INSERT INTO events (title, start, end, all_day, created_at, updated_at, version)
         VALUES ('Team lunch', ?, ?, ?, '2026-05-01T08:00:00.000Z', '2026-05-01T09:00:00.000Z', 3)`,
      )
      .run(start, end, isAllDay ? 1 : 0);
    return Number(result.lastInsertRowid);
  }

  const readEnds = (db: OpenDb) => db.prepare("SELECT end FROM events ORDER BY id").pluck().all();
  const addLunch = (db: OpenDb) => addEvent(db, "2026-05-02T10:00:00.000Z", "2026-05-02T12:00:00.000Z");

  it("keeps every event, person row, log row, name and device", () => {
    const db = setupPrevious();
    addLunch(db);
    db.exec(`
      INSERT INTO event_people (event_id, name_id) VALUES (1, 2);
      INSERT INTO devices (token_hash, name_id, label) VALUES ('mock-hash', 1, 'Phone');
      INSERT INTO change_log (event_id, editor_id, action, event_title, at)
      VALUES (1, 1, 'added', 'Team lunch', '2026-05-01T08:00:00.000Z');
    `);
    const readKept = () => ({
      events: db.prepare(`SELECT ${KEPT_EVENT_COLUMNS} FROM events`).all(),
      people: db.prepare("SELECT * FROM event_people").all(),
      log: db.prepare(`SELECT ${KEPT_LOG_COLUMNS} FROM change_log`).all(),
      names: db.prepare("SELECT id, name, is_admin, is_disabled, created_at FROM names").all(),
      devices: db.prepare("SELECT * FROM devices").all(),
    });
    const before = readKept();

    applySchema(db);

    expect(getSchemaVersion(db)).toBe(9);
    expect(readKept()).toEqual(before);
    expect(getEvent(db, 1)).toMatchObject({ timeZone: null, people: [2] });
  });

  it("removes the end of each timed event that lasts exactly one hour", () => {
    const db = setupPrevious();
    addEvent(db, "2026-05-02T10:00:00.000Z", "2026-05-02T11:00:00.000Z");
    // The same instants written differently, so that only comparing instants finds the hour.
    addEvent(db, "2026-05-02T10:00:00Z", "2026-05-02T11:00:00.000Z");

    applySchema(db);

    expect(readEnds(db)).toEqual([null, null]);
  });

  it.each([
    ["a half-hour event", "2026-05-02T10:00:00.000Z", "2026-05-02T10:30:00.000Z", false],
    ["a timed event spanning days", "2026-05-02T22:00:00.000Z", "2026-05-04T02:00:00.000Z", false],
    ["a timed event ending at its start", "2026-05-02T10:00:00.000Z", "2026-05-02T10:00:00.000Z", false],
    ["an all-day event", "2026-05-02T00:00:00.000Z", "2026-05-02T23:59:00.000Z", true],
    ["an all-day event lasting one hour", "2026-05-02T10:00:00.000Z", "2026-05-02T11:00:00.000Z", true],
  ])("keeps the end of %s", (_case, start, end, isAllDay) => {
    const db = setupPrevious();
    addEvent(db, start, end, isAllDay);

    applySchema(db);

    expect(readEnds(db)).toEqual([end]);
  });

  it.each([
    ["the newest event was deleted", [2]],
    ["every event was deleted", [1, 2]],
  ])("does not reuse an id when %s", (_case, deletedIds) => {
    const db = setupPrevious();
    addLunch(db);
    addLunch(db);
    for (const id of deletedIds) db.prepare("DELETE FROM events WHERE id = ?").run(id);

    applySchema(db);

    expect(addLunch(db)).toBe(3);
  });

  it("starts at id 1 when there never was an event", () => {
    const db = setupPrevious();

    applySchema(db);

    expect(addLunch(db)).toBe(1);
  });

  it("stops at a reference that points at no row and names its table and rowid", () => {
    const db = setupPrevious();
    addEvent(db, "2026-05-02T10:00:00.000Z", "2026-05-02T11:00:00.000Z");
    db.pragma("foreign_keys = OFF");
    db.exec("INSERT INTO event_people (event_id, name_id) VALUES (1, 99)");
    db.pragma("foreign_keys = ON");

    expect(() => applySchema(db)).toThrow(/event_people 1: points at no row/);

    expect(getSchemaVersion(db)).toBe(5);
    expect(readEnds(db)).toEqual(["2026-05-02T11:00:00.000Z"]);
  });
});

describe("upgrade for repeats", () => {
  /** A database at the previous schema version: two events, people, a log and a device. */
  function setupPrevious(): ReturnType<typeof openDatabase> {
    const db = new Database(":memory:");
    applySchema(db, MIGRATIONS.slice(0, 6));
    db.exec(`
      INSERT INTO names (name) VALUES ('alice'), ('bob');
      INSERT INTO devices (token_hash, name_id, label) VALUES ('mock-hash', 1, 'Phone');
      INSERT INTO events (title, start, end, time_zone, version, created_at, updated_at)
      VALUES ('Team lunch', '2026-05-02T10:00:00.000Z', NULL, 'UTC', 3,
              '2026-05-01T08:00:00.000Z', '2026-05-01T09:00:00.000Z'),
             ('Old entry', '2026-05-03T10:00:00.000Z', NULL, NULL, 1,
              '2026-05-01T08:00:00.000Z', '2026-05-01T08:00:00.000Z');
      INSERT INTO event_people (event_id, name_id) VALUES (1, 2);
      INSERT INTO change_log (event_id, editor_id, action, event_title, at)
      VALUES (1, 1, 'added', 'Team lunch', '2026-05-01T08:00:00.000Z'),
             (1, 2, 'edited', 'Team lunch', '2026-05-01T09:00:00.000Z');
    `);
    return db;
  }

  it("keeps every row", () => {
    const db = setupPrevious();
    const readKept = () => ({
      events: db.prepare(`SELECT ${KEPT_EVENT_COLUMNS}, time_zone FROM events`).all(),
      people: db.prepare("SELECT * FROM event_people").all(),
      log: db.prepare(`SELECT ${KEPT_LOG_COLUMNS} FROM change_log`).all(),
      names: db.prepare("SELECT id, name, is_admin, is_disabled, created_at FROM names").all(),
      devices: db.prepare("SELECT * FROM devices").all(),
    });
    const before = readKept();

    applySchema(db);

    expect(readKept()).toEqual(before);
  });

  it("reads existing events as not repeating, last edited by the newest log row's editor", () => {
    const db = setupPrevious();

    applySchema(db);

    expect(getEvent(db, 1)).toMatchObject({ repeat: null, occurrenceDate: null, updatedBy: 2, people: [2] });
    expect(getEvent(db, 2)).toMatchObject({ repeat: null, updatedBy: null });
    expect(listChangeLog(db).map(({ scope, occurrenceDate }) => [scope, occurrenceDate])).toEqual([
      [null, null],
      [null, null],
    ]);
    expect(db.prepare("SELECT count(*) AS n FROM event_exceptions").get()).toEqual({ n: 0 });
  });

  it("refuses a log scope that is none of the three", () => {
    const db = setupPrevious();
    applySchema(db);

    expect(() => db.exec("UPDATE change_log SET scope = 'some'")).toThrow(/CHECK/);
  });
});

describe("devices and names tables", () => {
  const insertName = "INSERT INTO names (name) VALUES (?)";

  it("defaults created_at to the same text form as toISOString", () => {
    const db = openDatabase(":memory:");

    db.prepare(insertName).run("alice");

    const row = db.prepare("SELECT * FROM names").get() as { created_at: string };
    expect(row).toMatchObject({ is_admin: 0, is_disabled: 0 });
    expect(new Date(row.created_at).toISOString()).toBe(row.created_at);
  });

  it("refuses a name that differs from a stored one only in case", () => {
    const db = openDatabase(":memory:");
    db.prepare(insertName).run("alice");

    expect(() => db.prepare(insertName).run("Alice")).toThrow(/UNIQUE/);
  });

  it.each([
    ["a waiting device without a code", "NULL, NULL, NULL, NULL"],
    ["a waiting device with a label", "NULL, 'Phone', 'ABC234', '2026-05-01T08:10:00.000Z'"],
    ["a registered device that keeps its code", "1, 'Phone', 'ABC234', '2026-05-01T08:10:00.000Z'"],
    ["a registered device without a label", "1, NULL, NULL, NULL"],
  ])("refuses %s", (_case, values) => {
    const db = openDatabase(":memory:");
    db.prepare(insertName).run("alice");

    expect(() =>
      db.exec(
        `INSERT INTO devices (token_hash, name_id, label, code, code_expires_at)
         VALUES ('mock-hash', ${values})`,
      ),
    ).toThrow(/CHECK/);
  });
});

describe("name colours and the rename log", () => {
  const COLOUR_COLUMN_STEP = MIGRATIONS.length - 2;

  const readColours = (db: Database.Database) =>
    db
      .prepare(
        `SELECT c.colour FROM names n
         LEFT JOIN names_to_colours nc ON nc.name_id = n.id
         LEFT JOIN colours c ON c.colour_id = nc.colour_id ORDER BY n.id`,
      )
      .pluck()
      .all();

  it("gives existing names colours in id order", () => {
    const db = new Database(":memory:");
    applySchema(db, MIGRATIONS.slice(0, COLOUR_COLUMN_STEP));
    for (const name of ["mock1", "mock2", "mock3"]) {
      db.prepare("INSERT INTO names (name) VALUES (?)").run(name);
    }

    applySchema(db);

    expect(readColours(db)).toEqual(["blue", "purple", "coral"]);
  });

  it("leaves a name past the twelfth without a colour and holds each colour once", () => {
    const db = new Database(":memory:");
    applySchema(db, MIGRATIONS.slice(0, COLOUR_COLUMN_STEP));
    for (let n = 1; n <= 13; n += 1) {
      db.prepare("INSERT INTO names (name) VALUES (?)").run(`mock${n}`);
    }

    applySchema(db);

    const colours = readColours(db);
    expect(colours[12]).toBeNull();
    expect(new Set(colours.slice(0, 12)).size).toBe(12);
  });

  it("keeps every existing row when it upgrades from the version before the colours", () => {
    const db = new Database(":memory:");
    applySchema(db, MIGRATIONS.slice(0, COLOUR_COLUMN_STEP));
    db.prepare("INSERT INTO names (name, is_admin) VALUES ('mock1', 1)").run();
    db.prepare("INSERT INTO names (name) VALUES ('mock2')").run();
    db.prepare(
      `INSERT INTO devices (token_hash, name_id, label) VALUES ('mockhash', 2, 'mock phone')`,
    ).run();
    const readKept = () => ({
      names: db.prepare("SELECT id, name, is_admin, is_disabled, created_at FROM names").all(),
      devices: db.prepare("SELECT * FROM devices").all(),
    });
    const before = readKept();

    applySchema(db);

    expect(getSchemaVersion(db)).toBe(COLOUR_COLUMN_STEP + 2);
    expect(readKept()).toEqual(before);
    expect(readColours(db)).toEqual(["blue", "purple"]);
  });

  it("has the newest version and no colour column on a fresh database", () => {
    const db = openDatabase(":memory:");

    expect(getSchemaVersion(db)).toBe(MIGRATIONS.length);
    const columns = db.prepare("SELECT name FROM pragma_table_info('names')").pluck().all();
    expect(columns).not.toContain("colour");
  });

  it("seeds colours with the twelve ids in order", () => {
    const db = openDatabase(":memory:");

    const rows = db.prepare("SELECT colour_id, colour FROM colours ORDER BY colour_id").all();

    expect(rows).toEqual(COLOUR_IDS.map((colour, position) => ({ colour_id: position + 1, colour })));
  });

  it("refuses a second pairing for the same name", () => {
    const db = openDatabase(":memory:");
    db.prepare("INSERT INTO names (name) VALUES ('alice')").run();
    db.prepare("INSERT INTO names_to_colours (name_id, colour_id) VALUES (1, 1)").run();

    expect(() => db.prepare("INSERT INTO names_to_colours (name_id, colour_id) VALUES (1, 2)").run()).toThrow(
      /UNIQUE/,
    );
  });

  it("refuses a second pairing for the same colour", () => {
    const db = openDatabase(":memory:");
    db.prepare("INSERT INTO names (name) VALUES ('alice')").run();
    db.prepare("INSERT INTO names (name) VALUES ('bob')").run();
    db.prepare("INSERT INTO names_to_colours (name_id, colour_id) VALUES (1, 5)").run();

    expect(() => db.prepare("INSERT INTO names_to_colours (name_id, colour_id) VALUES (2, 5)").run()).toThrow(
      /UNIQUE/,
    );
  });

  it("keeps existing admin log rows and accepts a rename row", () => {
    const db = new Database(":memory:");
    applySchema(db, MIGRATIONS.slice(0, COLOUR_COLUMN_STEP));
    db.prepare("INSERT INTO names (name) VALUES ('mock1')").run();
    db.prepare(
      `INSERT INTO admin_log (actor_id, action, target_name_id, at)
       VALUES (1, 'name_added', 1, '2026-05-01T08:00:00.000Z')`,
    ).run();

    applySchema(db);
    db.prepare(
      `INSERT INTO admin_log (actor_id, action, target_name_id, at, old_name, new_name)
       VALUES (1, 'name_renamed', 1, '2026-05-02T08:00:00.000Z', 'mock1', 'mock one')`,
    ).run();

    expect(db.prepare("SELECT id, action FROM admin_log ORDER BY id").all()).toEqual([
      { id: 1, action: "name_added" },
      { id: 2, action: "name_renamed" },
    ]);
  });

  it("refuses a rename row without both names", () => {
    const db = openDatabase(":memory:");
    db.prepare("INSERT INTO names (name) VALUES ('alice')").run();

    expect(() =>
      db
        .prepare(
          `INSERT INTO admin_log (actor_id, action, target_name_id, at)
           VALUES (1, 'name_renamed', 1, '2026-05-02T08:00:00.000Z')`,
        )
        .run(),
    ).toThrow(/CHECK/);
  });
});

