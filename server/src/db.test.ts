import Database from "better-sqlite3";
import { describe, expect, it } from "vitest";
import { MIGRATIONS, applySchema, getSchemaVersion, openDatabase } from "./db.js";
import { getEvent } from "./events.js";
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
     VALUES ('Team lunch', 'social', '2026-05-02T10:00:00.000Z', '2026-05-02T11:00:00.000Z',
             '2026-05-01T08:00:00.000Z', '2026-05-01T08:00:00.000Z')`,
  ).run();
}

/** The event columns that every schema version has. */
const KEPT_EVENT_COLUMNS = "id, title, start, end, all_day, version, created_at, updated_at";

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
    expect(getSchemaVersion(db)).toBe(5);
    expect(() => applySchema(db)).not.toThrow();
    expect(getSchemaVersion(db)).toBe(5);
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

    expect(getSchemaVersion(db)).toBe(5);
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

  it("drops only the category when it upgrades a database at the previous version", () => {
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
      log: db.prepare("SELECT * FROM change_log").all(),
      names: db.prepare("SELECT * FROM names").all(),
      devices: db.prepare("SELECT * FROM devices").all(),
    });
    const before = readKept();

    applySchema(db);

    expect(readKept()).toEqual(before);
    const columns = db.prepare("SELECT name FROM pragma_table_info('events')").pluck().all();
    expect(columns.join(", ")).toBe(KEPT_EVENT_COLUMNS);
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
