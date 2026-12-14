import Database from "better-sqlite3";
import { describe, expect, it } from "vitest";
import { MIGRATIONS, applySchema, getSchemaVersion, type Db } from "./db.js";
import { UpgradeBlockedError, upgradeToIds, type BadRow } from "./upgradeToIds.js";

const AT = "2026-05-01T08:00:00.000Z";
const TOO_LONG = "x".repeat(61);
const STEP_2 = MIGRATIONS.slice(0, 2);

/** A step 2 database that holds the names alice (id 1) and bob (id 2). */
function createOldDatabase(): Db {
  const db = new Database(":memory:");
  applySchema(db, STEP_2);
  addName(db, "alice");
  addName(db, "bob");
  return db;
}

function addName(db: Db, name: string): void {
  db.prepare("INSERT INTO names (name, created_at) VALUES (?, ?)").run(name, AT);
}

function addDevice(db: Db, nameId: number, label: string): number {
  const count = db.prepare("SELECT count(*) FROM devices").pluck().get() as number;
  const result = db
    .prepare("INSERT INTO devices (token_hash, name_id, label, created_at) VALUES (?, ?, ?, ?)")
    .run(`mock-hash-${count}`, nameId, label, AT);
  return Number(result.lastInsertRowid);
}

function addChange(db: Db, editor: string, at = AT): void {
  db.prepare(
    `INSERT INTO change_log (event_id, editor, action, event_title, at)
     VALUES (1, ?, 'added', 'Team lunch', ?)`,
  ).run(editor, at);
}

function addAdminRow(db: Db, actor: string, action: string, target: string, at = AT): void {
  db.prepare("INSERT INTO admin_log (actor, action, target, at) VALUES (?, ?, ?, ?)").run(
    actor,
    action,
    target,
    at,
  );
}

function upgrade(db: Db): void {
  applySchema(db, [...STEP_2, upgradeToIds]);
}

function readEverything(db: Db) {
  const readAll = (table: string) => db.prepare(`SELECT * FROM ${table} ORDER BY id`).all();
  return {
    version: getSchemaVersion(db),
    schema: db.prepare("SELECT name, sql FROM sqlite_master ORDER BY name").all(),
    names: readAll("names"),
    devices: readAll("devices"),
    changes: readAll("change_log"),
    adminRows: readAll("admin_log"),
  };
}

function readBadRows(db: Db): readonly BadRow[] {
  try {
    upgrade(db);
  } catch (error) {
    if (error instanceof UpgradeBlockedError) {
      return error.badRows;
    }
    throw error;
  }
  return [];
}

/** Stores a row that a table check refuses, as a hand edit with the checks off could. */
function ignoringChecks(db: Db, change: () => void): void {
  db.pragma("ignore_check_constraints = ON");
  change();
  db.pragma("ignore_check_constraints = OFF");
}

/** The device columns that the shape rules look at; a column left out is empty. */
interface DeviceShape {
  nameId?: number;
  label?: string;
  code?: string;
  expiresAt?: string;
}

function addDeviceShape(db: Db, shape: DeviceShape): void {
  ignoringChecks(db, () =>
    db
      .prepare(
        `INSERT INTO devices (token_hash, name_id, label, code, code_expires_at, created_at)
         VALUES ('mock-shape', ?, ?, ?, ?, ?)`,
      )
      .run(
        shape.nameId ?? null,
        shape.label ?? null,
        shape.code ?? null,
        shape.expiresAt ?? null,
        AT,
      ),
  );
}

const WAITING = { code: "ABC234", expiresAt: AT };
const REGISTERED = { nameId: 1, label: "Phone" };

describe("upgradeToIds row checks", () => {
  it.each<[string, DeviceShape]>([
    ["a name_id and no label", { nameId: 1 }],
    ["a label and no name_id", { label: "Phone" }],
    ["no name, label, code or expiry", {}],
    ["a code and no expiry", { code: WAITING.code }],
    ["an expiry and no code", { expiresAt: WAITING.expiresAt }],
    ["a name_id on a waiting device", { ...WAITING, nameId: 1 }],
    ["a label on a waiting device", { ...WAITING, label: "Phone" }],
    ["a code on a registered device", { ...REGISTERED, code: WAITING.code }],
    ["an expiry on a registered device", { ...REGISTERED, expiresAt: WAITING.expiresAt }],
    ["a code and expiry on a registered device", { ...REGISTERED, ...WAITING }],
  ])("reports a device row that has %s", (_case, shape) => {
    const db = createOldDatabase();
    addDeviceShape(db, shape);

    expect(readBadRows(db)).toEqual([
      { table: "devices", id: 1, reason: "device is neither waiting nor registered" },
    ]);
  });

  it.each<[string, (db: Db) => void, BadRow]>([
    [
      "a name breaks the length rule",
      (db) => ignoringChecks(db, () => addName(db, TOO_LONG)),
      { table: "names", id: 3, reason: "name is not 1 to 60 characters" },
    ],
    [
      "a device label breaks the length rule",
      (db) => ignoringChecks(db, () => addDevice(db, 1, "")),
      { table: "devices", id: 1, reason: "label is not 1 to 60 characters" },
    ],
    [
      "a device name_id points at no name",
      (db) => {
        db.pragma("foreign_keys = OFF");
        addDevice(db, 99, "Kitchen tablet");
        db.pragma("foreign_keys = ON");
      },
      { table: "devices", id: 1, reason: "name_id points at no name" },
    ],
    [
      "a change-log editor to be added breaks the length rule",
      (db) => addChange(db, TOO_LONG),
      { table: "change_log", id: 1, reason: "editor is not 1 to 60 characters" },
    ],
    [
      "an admin-log actor is not a stored name",
      (db) => addAdminRow(db, "carol", "name_added", "bob"),
      { table: "admin_log", id: 1, reason: "actor is not a stored name" },
    ],
    [
      "an admin-log name target is not a stored name",
      (db) => addAdminRow(db, "alice", "name_disabled", "carol"),
      { table: "admin_log", id: 1, reason: "target is not a stored name" },
    ],
    [
      "a registration target ends in no stored name",
      (db) => addAdminRow(db, "alice", "device_registered", "Kitchen tablet to carol"),
      { table: "admin_log", id: 1, reason: "target cannot be split into a label and a stored name" },
    ],
    [
      "a registration target ends in a stored name with other capitals",
      (db) => addAdminRow(db, "alice", "device_registered", "Kitchen tablet to Bob"),
      { table: "admin_log", id: 1, reason: "target cannot be split into a label and a stored name" },
    ],
    [
      "a registration target ends in more than one stored name",
      (db) => {
        addName(db, "mum to bob");
        addAdminRow(db, "alice", "device_registered", "Gift to mum to bob");
      },
      { table: "admin_log", id: 1, reason: "target cannot be split into a label and a stored name" },
    ],
    [
      "a registration label breaks the length rule",
      (db) => addAdminRow(db, "alice", "device_registered", `${TOO_LONG} to bob`),
      { table: "admin_log", id: 1, reason: "label is not 1 to 60 characters" },
    ],
    [
      "a removal label breaks the length rule",
      (db) => addAdminRow(db, "alice", "device_removed", TOO_LONG),
      { table: "admin_log", id: 1, reason: "label is not 1 to 60 characters" },
    ],
    [
      "a change-log action is unknown",
      (db) =>
        ignoringChecks(db, () =>
          db.exec(
            `INSERT INTO change_log (event_id, editor, action, event_title, at)
             VALUES (1, 'alice', 'renamed', 'Team lunch', '${AT}')`,
          ),
        ),
      { table: "change_log", id: 1, reason: "action is not a known action" },
    ],
    [
      "an admin-log action is unknown, whatever its target",
      (db) => ignoringChecks(db, () => addAdminRow(db, "alice", "name_renamed", "carol")),
      { table: "admin_log", id: 1, reason: "action is not a known action" },
    ],
  ])("reports the row when %s", (_case, arrange, expected) => {
    const db = createOldDatabase();
    arrange(db);

    expect(readBadRows(db)).toEqual([expected]);
  });

  it("reports every bad row together and changes no data", () => {
    const db = createOldDatabase();
    addChange(db, "Someone");
    addAdminRow(db, "carol", "name_added", "bob");
    addAdminRow(db, "alice", "admin_given", "carol");
    const before = readEverything(db);

    expect(readBadRows(db)).toEqual([
      { table: "admin_log", id: 1, reason: "actor is not a stored name" },
      { table: "admin_log", id: 2, reason: "target is not a stored name" },
    ]);
    expect(readEverything(db)).toEqual(before);
  });

  it("names no person or device in the error message", () => {
    const db = createOldDatabase();
    addAdminRow(db, "carol", "device_registered", "Kitchen tablet to carol");

    expect(() => upgrade(db)).toThrow(
      expect.objectContaining({
        message: [
          "The database cannot be upgraded until these rows are fixed:",
          "  admin_log 1: actor is not a stored name",
          "  admin_log 1: target cannot be split into a label and a stored name",
        ].join("\n"),
      }),
    );
  });
});

const UPGRADED_AT = "2026-06-01T00:00:00.000Z";

function upgradeAtFixedTime(db: Db): void {
  applySchema(db, [...STEP_2, (old) => upgradeToIds(old, { clock: () => UPGRADED_AT })]);
}

/** A distinct time per number, to tell the log rows apart. */
function timeOf(minute: number): string {
  return `2026-05-01T09:${String(minute).padStart(2, "0")}:00.000Z`;
}

/** Both logs of a step 2 database, as text. */
function readOldLogs(db: Db) {
  return {
    changes: db.prepare("SELECT * FROM change_log ORDER BY id").all(),
    adminRows: db.prepare("SELECT * FROM admin_log ORDER BY id").all(),
  };
}

/** Both logs of an upgraded database, with the text looked up as the API has to. */
function readNewLogs(db: Db) {
  return {
    changes: db
      .prepare(
        `SELECT c.id, c.event_id, n.name AS editor, c.action, c.event_title, c.at
         FROM change_log c JOIN names n ON n.id = c.editor_id ORDER BY c.id`,
      )
      .all(),
    adminRows: db
      .prepare(
        `SELECT a.id, actor.name AS actor, a.action,
           CASE a.action
             WHEN 'device_registered' THEN device.label || ' to ' || owner.name
             WHEN 'device_removed' THEN device.label
             ELSE target.name
           END AS target,
           a.at
         FROM admin_log a
         JOIN names actor ON actor.id = a.actor_id
         LEFT JOIN names target ON target.id = a.target_name_id
         LEFT JOIN devices device ON device.id = a.target_device_id
         LEFT JOIN names owner ON owner.id = device.name_id
         ORDER BY a.id`,
      )
      .all(),
  };
}

function readDevices(db: Db) {
  return db
    .prepare("SELECT id, name_id, label, created_at, removed_at FROM devices ORDER BY id")
    .all();
}

function readLoggedDeviceIds(db: Db): unknown[] {
  return db.prepare("SELECT target_device_id FROM admin_log ORDER BY id").pluck().all();
}

describe("upgradeToIds conversion", () => {
  it("adds one disabled name for editors that are only in the change log", () => {
    const db = createOldDatabase();
    addChange(db, "Carol");
    addChange(db, "carol");
    addChange(db, "Carol");

    upgradeAtFixedTime(db);

    const names = db.prepare("SELECT id, name, is_admin, is_disabled FROM names ORDER BY id").all();
    expect(names.slice(2)).toEqual([{ id: 3, name: "Carol", is_admin: 0, is_disabled: 1 }]);
    expect(db.prepare("SELECT editor_id FROM change_log").pluck().all()).toEqual([3, 3, 3]);
  });

  it("gives a log entry the capitals of the stored name", () => {
    const db = createOldDatabase();
    addChange(db, "Alice");
    addAdminRow(db, "ALICE", "name_disabled", "Bob");

    upgradeAtFixedTime(db);

    expect(readNewLogs(db)).toMatchObject({
      changes: [{ editor: "alice" }],
      adminRows: [{ actor: "alice", target: "bob" }],
    });
  });

  it("keeps every name entry reading as before", () => {
    const db = createOldDatabase();
    const actions = ["name_added", "name_disabled", "name_enabled", "admin_given", "admin_removed"];
    for (const action of actions) {
      addAdminRow(db, "alice", action, "bob");
    }
    addChange(db, "bob");
    const before = readOldLogs(db);

    upgradeAtFixedTime(db);

    expect(readNewLogs(db)).toEqual(before);
    expect(getSchemaVersion(db)).toBe(3);
  });

  it("recreates a removed device from its registration and removal", () => {
    const db = createOldDatabase();
    addAdminRow(db, "alice", "device_registered", "Kitchen tablet to bob", timeOf(1));
    addAdminRow(db, "alice", "device_removed", "Kitchen tablet", timeOf(2));
    const before = readOldLogs(db);

    upgradeAtFixedTime(db);

    expect(readNewLogs(db)).toEqual(before);
    expect(readDevices(db)).toEqual([
      { id: 1, name_id: 2, label: "Kitchen tablet", created_at: timeOf(1), removed_at: timeOf(2) },
    ]);
    expect(readLoggedDeviceIds(db)).toEqual([1, 1]);
    expect(db.prepare("SELECT token_hash FROM devices").pluck().all()).toEqual(["removed-1"]);
  });

  it("gives a removal with no registration a removed device with no name", () => {
    const db = createOldDatabase();
    addAdminRow(db, "alice", "device_removed", "Kitchen tablet", timeOf(1));
    const before = readOldLogs(db);

    upgradeAtFixedTime(db);

    expect(readNewLogs(db)).toEqual(before);
    expect(readDevices(db)).toEqual([
      { id: 1, name_id: null, label: "Kitchen tablet", created_at: timeOf(1), removed_at: timeOf(1) },
    ]);
  });

  it("dates a hand-deleted device as removed at the upgrade", () => {
    const db = createOldDatabase();
    addAdminRow(db, "alice", "device_registered", "Kitchen tablet to bob", timeOf(1));
    const before = readOldLogs(db);

    upgradeAtFixedTime(db);

    expect(readNewLogs(db)).toEqual(before);
    expect(readDevices(db)).toEqual([
      { id: 1, name_id: 2, label: "Kitchen tablet", created_at: timeOf(1), removed_at: UPGRADED_AT },
    ]);
  });

  it("does not let a removal close the registration of a device that is still there", () => {
    const db = createOldDatabase();
    const survivorId = addDevice(db, 2, "Phone");
    addAdminRow(db, "alice", "device_registered", "Phone to alice", timeOf(1));
    addAdminRow(db, "alice", "device_registered", "Phone to bob", timeOf(2));
    addAdminRow(db, "alice", "device_removed", "Phone", timeOf(3));
    const before = readOldLogs(db);

    upgradeAtFixedTime(db);

    expect(readNewLogs(db)).toEqual(before);
    expect(readDevices(db)).toEqual([
      { id: survivorId, name_id: 2, label: "Phone", created_at: AT, removed_at: null },
      { id: 2, name_id: 1, label: "Phone", created_at: timeOf(1), removed_at: timeOf(3) },
    ]);
    expect(readLoggedDeviceIds(db)).toEqual([2, survivorId, 2]);
  });

  it("keeps apart two removed devices with the same label", () => {
    const db = createOldDatabase();
    addAdminRow(db, "alice", "device_registered", "Phone to alice", timeOf(1));
    addAdminRow(db, "alice", "device_removed", "Phone", timeOf(2));
    addAdminRow(db, "alice", "device_registered", "Phone to bob", timeOf(3));
    addAdminRow(db, "alice", "device_removed", "Phone", timeOf(4));
    const before = readOldLogs(db);

    upgradeAtFixedTime(db);

    expect(readNewLogs(db)).toEqual(before);
    expect(readDevices(db)).toMatchObject([
      { name_id: 1, created_at: timeOf(1), removed_at: timeOf(2) },
      { name_id: 2, created_at: timeOf(3), removed_at: timeOf(4) },
    ]);
  });

  it("splits a label that holds ' to ' at the stored name", () => {
    const db = createOldDatabase();
    addAdminRow(db, "alice", "device_registered", "Gift to mum to bob", timeOf(1));
    addAdminRow(db, "alice", "device_removed", "Gift to mum", timeOf(2));
    const before = readOldLogs(db);

    upgradeAtFixedTime(db);

    expect(readNewLogs(db)).toEqual(before);
    expect(readDevices(db)).toMatchObject([{ name_id: 2, label: "Gift to mum" }]);
  });

  it("keeps names, registered devices and waiting devices, with or without log entries", () => {
    const db = createOldDatabase();
    addDevice(db, 1, "Kitchen tablet");
    db.prepare(
      `INSERT INTO devices (token_hash, code, code_expires_at, last_seen_at, created_at)
       VALUES ('mock-waiting', 'ABC234', ?, ?, ?)`,
    ).run(timeOf(10), AT, AT);
    db.prepare(
      `INSERT INTO events (title, category, start, end, created_at, updated_at)
       VALUES ('Team lunch', 'social', ?, ?, ?, ?)`,
    ).run(AT, AT, AT, AT);
    const readKept = () => ({
      events: db.prepare("SELECT * FROM events").all(),
      names: db.prepare("SELECT * FROM names").all(),
      devices: db
        .prepare(
          `SELECT id, token_hash, name_id, label, code, code_expires_at, last_seen_at, created_at
           FROM devices ORDER BY id`,
        )
        .all(),
    });
    const before = readKept();

    upgradeAtFixedTime(db);

    expect(readKept()).toEqual(before);
    expect(db.prepare("SELECT removed_at FROM devices").pluck().all()).toEqual([null, null]);
  });

  it("recreates the change-log index", () => {
    const db = createOldDatabase();

    upgradeAtFixedTime(db);

    const index = db.prepare("SELECT tbl_name FROM sqlite_master WHERE name = 'change_log_at'");
    expect(index.pluck().get()).toBe("change_log");
  });

  it("runs from the beginning once the reported row is fixed", () => {
    const db = createOldDatabase();
    addAdminRow(db, "carol", "name_added", "bob");
    expect(() => upgradeAtFixedTime(db)).toThrow(UpgradeBlockedError);

    db.exec("UPDATE admin_log SET actor = 'alice'");
    upgradeAtFixedTime(db);

    expect(getSchemaVersion(db)).toBe(3);
    expect(readNewLogs(db).adminRows).toMatchObject([{ actor: "alice", target: "bob" }]);
  });
});

function createUpgradedDatabase(): Db {
  const db = createOldDatabase();
  addDevice(db, 1, "Kitchen tablet");
  upgradeAtFixedTime(db);
  return db;
}

describe("tables after upgradeToIds", () => {
  const insertDevice = `INSERT INTO devices
    (token_hash, name_id, label, code, code_expires_at, removed_at) VALUES ('mock-new', `;
  const insertAdminRow = `INSERT INTO admin_log
    (actor_id, action, target_name_id, target_device_id, at) VALUES (`;
  const nameActions = [
    "name_added",
    "name_disabled",
    "name_enabled",
    "admin_given",
    "admin_removed",
  ];
  const deviceActions = ["device_registered", "device_removed"];

  it.each([
    ["a waiting device", `NULL, NULL, 'ABC234', '${AT}', NULL`],
    ["a registered device", "1, 'Phone', NULL, NULL, NULL"],
    ["a removed device with a name", `1, 'Phone', NULL, NULL, '${AT}'`],
    ["a removed device with no name", `NULL, 'Phone', NULL, NULL, '${AT}'`],
  ])("accept %s", (_case, values) => {
    const db = createUpgradedDatabase();

    expect(() => db.exec(`${insertDevice}${values})`)).not.toThrow();
  });

  it.each([
    ["a waiting device without a code", "NULL, NULL, NULL, NULL, NULL"],
    ["a waiting device with a label", `NULL, 'Phone', 'ABC234', '${AT}', NULL`],
    ["a registered device that keeps its code", `1, 'Phone', 'ABC234', '${AT}', NULL`],
    ["a registered device without a label", "1, NULL, NULL, NULL, NULL"],
    ["a removed device without a label", `1, NULL, NULL, NULL, '${AT}'`],
    ["a removed device that keeps a code", `NULL, 'Phone', 'ABC234', '${AT}', '${AT}'`],
    ["a removed device with an empty label", `NULL, '', NULL, NULL, '${AT}'`],
    ["a device whose name is not stored", "99, 'Phone', NULL, NULL, NULL"],
  ])("refuse %s", (_case, values) => {
    const db = createUpgradedDatabase();

    expect(() => db.exec(`${insertDevice}${values})`)).toThrow(/constraint/);
  });

  it.each([
    ...nameActions.map((action) => [action, "1, NULL"]),
    ...deviceActions.map((action) => [action, "NULL, 1"]),
  ])("accept a %s entry with its one target", (action, targets) => {
    const db = createUpgradedDatabase();

    expect(() => db.exec(`${insertAdminRow}1, '${action}', ${targets}, '${AT}')`)).not.toThrow();
  });

  it.each([
    ...nameActions.flatMap((action) =>
      ["NULL, 1", "1, 1", "NULL, NULL"].map((targets) => [action, targets]),
    ),
    ...deviceActions.flatMap((action) =>
      ["1, NULL", "1, 1", "NULL, NULL"].map((targets) => [action, targets]),
    ),
  ])("refuse a %s entry with the targets %s", (action, targets) => {
    const db = createUpgradedDatabase();

    expect(() => db.exec(`${insertAdminRow}1, '${action}', ${targets}, '${AT}')`)).toThrow(/CHECK/);
  });

  it.each([
    ["an entry without an actor", "NULL, 'name_added', 1, NULL"],
    ["an actor that is not stored", "99, 'name_added', 1, NULL"],
    ["a target name that is not stored", "1, 'name_added', 99, NULL"],
    ["a target device that is not stored", "1, 'device_removed', NULL, 99"],
    ["an unknown action", "1, 'name_renamed', 1, NULL"],
  ])("refuse %s in the admin log", (_case, values) => {
    const db = createUpgradedDatabase();

    expect(() => db.exec(`${insertAdminRow}${values}, '${AT}')`)).toThrow(/constraint/);
  });

  it.each([
    ["no editor", "NULL, 'added'"],
    ["an editor that is not stored", "99, 'added'"],
    ["an unknown action", "1, 'renamed'"],
  ])("refuse a change-log row with %s", (_case, values) => {
    const db = createUpgradedDatabase();

    expect(() =>
      db.exec(
        `INSERT INTO change_log (event_id, editor_id, action, event_title, at)
         VALUES (1, ${values}, 'Team lunch', '${AT}')`,
      ),
    ).toThrow(/constraint/);
  });
});
