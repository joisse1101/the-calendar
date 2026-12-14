import {
  LABEL_MAX_LENGTH,
  NAME_MAX_LENGTH,
  adminActionSchema,
  changeActionSchema,
  type AdminAction,
} from "@calendar/shared";
import type { Db } from "./db.js";
import { removedTokenHash } from "./devices.js";

/** Stands between the label and the name in the old target text of a registration. */
const REGISTRATION_SEPARATOR = " to ";

export interface BadRow {
  table: "names" | "devices" | "change_log" | "admin_log";
  id: number;
  reason:
    | "name is not 1 to 60 characters"
    | "label is not 1 to 60 characters"
    | "editor is not 1 to 60 characters"
    | "action is not a known action"
    | "name_id points at no name"
    | "device is neither waiting nor registered"
    | "actor is not a stored name"
    | "target is not a stored name"
    | "target cannot be split into a label and a stored name";
}

/** Lists the rows by table, id and reason only, so the log holds no personal data. */
export class UpgradeBlockedError extends Error {
  constructor(readonly badRows: readonly BadRow[]) {
    const lines = badRows.map((row) => `  ${row.table} ${row.id}: ${row.reason}`);
    super(["The database cannot be upgraded until these rows are fixed:", ...lines].join("\n"));
    this.name = "UpgradeBlockedError";
  }
}

interface NameRow {
  id: number;
  name: string;
}

interface DeviceRow {
  id: number;
  name_id: number | null;
  label: string | null;
  code: string | null;
  code_expires_at: string | null;
}

interface ChangeRow {
  id: number;
  event_id: number;
  editor: string;
  action: string;
  event_title: string;
  at: string;
}

interface AdminRow {
  id: number;
  actor: string;
  action: AdminAction;
  target: string;
  at: string;
}

/** What the database holds before the upgrade, each table in the order of its ids. */
interface OldRows {
  names: NameRow[];
  devices: DeviceRow[];
  changes: ChangeRow[];
  adminRows: AdminRow[];
}

function readOldRows(db: Db): OldRows {
  return {
    names: db.prepare("SELECT id, name FROM names ORDER BY id").all() as NameRow[],
    devices: db
      .prepare("SELECT id, name_id, label, code, code_expires_at FROM devices ORDER BY id")
      .all() as DeviceRow[],
    changes: db.prepare("SELECT * FROM change_log ORDER BY id").all() as ChangeRow[],
    adminRows: db.prepare("SELECT * FROM admin_log ORDER BY id").all() as AdminRow[],
  };
}

/** The stored name that `text` means, ignoring case as the names table does. */
function findNameId(names: readonly NameRow[], text: string): number | undefined {
  const wanted = text.toLowerCase();
  const match =
    names.find((row) => row.name === text) ??
    names.find((row) => row.name.toLowerCase() === wanted);
  return match?.id;
}

/** The parts of `"<label> to <name>"`, unless no stored name or more than one ends it. */
function splitRegistration(
  target: string,
  names: readonly NameRow[],
): { label: string; nameId: number } | undefined {
  const matches = names.filter((row) => target.endsWith(REGISTRATION_SEPARATOR + row.name));
  if (matches.length !== 1) {
    return undefined;
  }
  const [owner] = matches;
  const labelLength = target.length - REGISTRATION_SEPARATOR.length - owner.name.length;
  return { label: target.slice(0, labelLength), nameId: owner.id };
}

function isValidLength(text: string, maxLength: number): boolean {
  // Counted in code points, as SQLite's length() counts in the table checks.
  const length = [...text].length;
  return length >= 1 && length <= maxLength;
}

function findBadTargetReason(row: AdminRow, names: readonly NameRow[]): BadRow["reason"] | undefined {
  // The action says what the target holds, so without a known one the target cannot be judged.
  if (!adminActionSchema.safeParse(row.action).success) {
    return "action is not a known action";
  }
  if (row.action === "device_registered") {
    const parts = splitRegistration(row.target, names);
    if (!parts) {
      return "target cannot be split into a label and a stored name";
    }
    return isValidLength(parts.label, LABEL_MAX_LENGTH)
      ? undefined
      : "label is not 1 to 60 characters";
  }
  if (row.action === "device_removed") {
    return isValidLength(row.target, LABEL_MAX_LENGTH)
      ? undefined
      : "label is not 1 to 60 characters";
  }
  return findNameId(names, row.target) === undefined ? "target is not a stored name" : undefined;
}

/** The two shapes the devices table allows before the upgrade; the new table check needs one. */
function isWaitingOrRegistered(row: DeviceRow): boolean {
  const isWaiting =
    row.name_id === null && row.label === null && row.code !== null && row.code_expires_at !== null;
  const isRegistered =
    row.name_id !== null && row.label !== null && row.code === null && row.code_expires_at === null;
  return isWaiting || isRegistered;
}

/** Every row that cannot be converted without guessing. */
function findBadRows({ names, devices, changes, adminRows }: OldRows): BadRow[] {
  const badRows: BadRow[] = [];
  const nameIds = new Set(names.map((row) => row.id));

  for (const row of names) {
    if (!isValidLength(row.name, NAME_MAX_LENGTH)) {
      badRows.push({ table: "names", id: row.id, reason: "name is not 1 to 60 characters" });
    }
  }
  for (const row of devices) {
    if (!isWaitingOrRegistered(row)) {
      badRows.push({ table: "devices", id: row.id, reason: "device is neither waiting nor registered" });
    }
    if (row.name_id !== null && !nameIds.has(row.name_id)) {
      badRows.push({ table: "devices", id: row.id, reason: "name_id points at no name" });
    }
    if (row.label !== null && !isValidLength(row.label, LABEL_MAX_LENGTH)) {
      badRows.push({ table: "devices", id: row.id, reason: "label is not 1 to 60 characters" });
    }
  }
  for (const row of changes) {
    if (!changeActionSchema.safeParse(row.action).success) {
      badRows.push({ table: "change_log", id: row.id, reason: "action is not a known action" });
    }
    // An editor that matches a stored name takes that name, so its own length does not matter.
    const isUnstored = findNameId(names, row.editor) === undefined;
    if (isUnstored && !isValidLength(row.editor, NAME_MAX_LENGTH)) {
      badRows.push({ table: "change_log", id: row.id, reason: "editor is not 1 to 60 characters" });
    }
  }
  for (const row of adminRows) {
    if (findNameId(names, row.actor) === undefined) {
      badRows.push({ table: "admin_log", id: row.id, reason: "actor is not a stored name" });
    }
    const reason = findBadTargetReason(row, names);
    if (reason) {
      badRows.push({ table: "admin_log", id: row.id, reason });
    }
  }
  return badRows;
}

/** An admin-log row about a device, with its target text taken apart. */
interface DeviceEntry {
  logId: number;
  at: string;
  label: string;
}

interface Registration extends DeviceEntry {
  nameId: number;
}

/** A device removed before the upgrade, with the log rows that are about it. */
interface RemovedDevice {
  nameId: number | null;
  label: string;
  createdAt: string;
  removedAt: string;
  logIds: number[];
}

interface DevicePairing {
  /** Per admin-log id, the device that still exists and is what the row is about. */
  existingDeviceIds: Map<number, number>;
  removedDevices: RemovedDevice[];
}

function readDeviceEntries(
  { adminRows }: OldRows,
  names: readonly NameRow[],
): { registrations: Registration[]; removals: DeviceEntry[] } {
  const registrations: Registration[] = [];
  const removals: DeviceEntry[] = [];
  for (const row of adminRows) {
    if (row.action === "device_registered") {
      const parts = splitRegistration(row.target, names);
      if (parts) {
        registrations.push({ logId: row.id, at: row.at, ...parts });
      }
    } else if (row.action === "device_removed") {
      removals.push({ logId: row.id, at: row.at, label: row.target });
    }
  }
  return { registrations, removals };
}

/**
 * Works out which device each registration and removal in the log is about. Registrations are
 * paired with the devices that still exist first, so that a removal cannot close the
 * registration of one of them.
 */
function pairDeviceEntries(rows: OldRows, upgradedAt: string): DevicePairing {
  const { registrations, removals } = readDeviceEntries(rows, rows.names);
  const existingDeviceIds = new Map<number, number>();

  const unpairedDevices = [...rows.devices].reverse();
  for (const registration of [...registrations].reverse()) {
    const index = unpairedDevices.findIndex(
      (device) => device.label === registration.label && device.name_id === registration.nameId,
    );
    if (index >= 0) {
      existingDeviceIds.set(registration.logId, unpairedDevices[index].id);
      unpairedDevices.splice(index, 1);
    }
  }

  const open = new Set(registrations.filter((entry) => !existingDeviceIds.has(entry.logId)));
  const removedDevices: RemovedDevice[] = [];
  for (const removal of removals) {
    const registration = [...open]
      .reverse()
      .find((entry) => entry.label === removal.label && entry.logId < removal.logId);
    if (registration) {
      open.delete(registration);
    }
    removedDevices.push({
      nameId: registration?.nameId ?? null,
      label: removal.label,
      createdAt: registration?.at ?? removal.at,
      removedAt: removal.at,
      logIds: registration ? [registration.logId, removal.logId] : [removal.logId],
    });
  }
  // What is still open belongs to a device that was deleted by hand.
  for (const registration of open) {
    removedDevices.push({
      nameId: registration.nameId,
      label: registration.label,
      createdAt: registration.at,
      removedAt: upgradedAt,
      logIds: [registration.logId],
    });
  }
  return { existingDeviceIds, removedDevices };
}

/** Adds each editor that no stored name matches, disabled, as its oldest entry wrote it. */
function addMissingNames(db: Db, { names, changes }: OldRows, now: string): NameRow[] {
  const insert = db.prepare("INSERT INTO names (name, is_disabled, created_at) VALUES (?, 1, ?)");
  const allNames = [...names];
  for (const { editor } of changes) {
    if (findNameId(allNames, editor) === undefined) {
      const id = Number(insert.run(editor, now).lastInsertRowid);
      allNames.push({ id, name: editor });
    }
  }
  return allNames;
}

// SQLite cannot change a column or a table check in place, so each rebuild makes a new table,
// copies the rows, drops the old one and renames.
function rebuildDevices(db: Db): void {
  db.exec(`
    CREATE TABLE devices_new (
      id              INTEGER PRIMARY KEY AUTOINCREMENT,
      token_hash      TEXT NOT NULL UNIQUE,
      name_id         INTEGER REFERENCES names (id),
      label           TEXT CHECK (length(label) BETWEEN 1 AND 60),
      code            TEXT UNIQUE,
      code_expires_at TEXT,
      last_seen_at    TEXT,
      created_at      TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
      removed_at      TEXT,
      CHECK (
        (removed_at IS NULL AND name_id IS NULL AND label IS NULL
          AND code IS NOT NULL AND code_expires_at IS NOT NULL)
        OR (removed_at IS NULL AND name_id IS NOT NULL AND label IS NOT NULL
          AND code IS NULL AND code_expires_at IS NULL)
        OR (removed_at IS NOT NULL AND label IS NOT NULL
          AND code IS NULL AND code_expires_at IS NULL)
      )
    );
    INSERT INTO devices_new
      (id, token_hash, name_id, label, code, code_expires_at, last_seen_at, created_at)
    SELECT id, token_hash, name_id, label, code, code_expires_at, last_seen_at, created_at
    FROM devices;
    DROP TABLE devices;
    ALTER TABLE devices_new RENAME TO devices;
  `);
}

/** Stores the removed devices and returns, per admin-log id, the device the row is about. */
function addRemovedDevices(
  db: Db,
  { existingDeviceIds, removedDevices }: DevicePairing,
): Map<number, number> {
  const insert = db.prepare(
    `INSERT INTO devices (id, token_hash, name_id, label, created_at, removed_at)
     VALUES (?, ?, ?, ?, ?, ?)`,
  );
  const deviceIds = new Map(existingDeviceIds);
  let id = db.prepare("SELECT coalesce(max(id), 0) FROM devices").pluck().get() as number;
  for (const device of removedDevices) {
    id += 1;
    const { nameId, label, createdAt, removedAt } = device;
    insert.run(id, removedTokenHash(id), nameId, label, createdAt, removedAt);
    for (const logId of device.logIds) {
      deviceIds.set(logId, id);
    }
  }
  return deviceIds;
}

function rebuildChangeLog(db: Db, changes: ChangeRow[], names: readonly NameRow[]): void {
  db.exec(`
    CREATE TABLE change_log_new (
      id          INTEGER PRIMARY KEY AUTOINCREMENT,
      event_id    INTEGER NOT NULL,
      editor_id   INTEGER NOT NULL REFERENCES names (id),
      action      TEXT NOT NULL CHECK (action IN ('added', 'edited', 'removed')),
      event_title TEXT NOT NULL,
      at          TEXT NOT NULL
    );
  `);
  const insert = db.prepare(
    `INSERT INTO change_log_new (id, event_id, editor_id, action, event_title, at)
     VALUES (?, ?, ?, ?, ?, ?)`,
  );
  for (const row of changes) {
    const editorId = findNameId(names, row.editor);
    insert.run(row.id, row.event_id, editorId, row.action, row.event_title, row.at);
  }
  db.exec(`
    DROP TABLE change_log;
    ALTER TABLE change_log_new RENAME TO change_log;
    CREATE INDEX change_log_at ON change_log (id DESC);
  `);
}

function rebuildAdminLog(
  db: Db,
  adminRows: AdminRow[],
  names: readonly NameRow[],
  deviceIds: ReadonlyMap<number, number>,
): void {
  db.exec(`
    CREATE TABLE admin_log_new (
      id               INTEGER PRIMARY KEY AUTOINCREMENT,
      actor_id         INTEGER NOT NULL REFERENCES names (id),
      action           TEXT NOT NULL CHECK (action IN (
        'name_added', 'name_disabled', 'name_enabled', 'admin_given', 'admin_removed',
        'device_registered', 'device_removed'
      )),
      target_name_id   INTEGER REFERENCES names (id),
      target_device_id INTEGER REFERENCES devices (id),
      at               TEXT NOT NULL,
      CHECK (
        (action IN ('device_registered', 'device_removed')
          AND target_device_id IS NOT NULL AND target_name_id IS NULL)
        OR (action NOT IN ('device_registered', 'device_removed')
          AND target_name_id IS NOT NULL AND target_device_id IS NULL)
      )
    );
  `);
  const insert = db.prepare(
    `INSERT INTO admin_log_new (id, actor_id, action, target_name_id, target_device_id, at)
     VALUES (?, ?, ?, ?, ?, ?)`,
  );
  for (const row of adminRows) {
    const isAboutDevice = row.action === "device_registered" || row.action === "device_removed";
    const targetNameId = isAboutDevice ? null : findNameId(names, row.target);
    const targetDeviceId = isAboutDevice ? deviceIds.get(row.id) : null;
    const actorId = findNameId(names, row.actor);
    insert.run(row.id, actorId, row.action, targetNameId, targetDeviceId, row.at);
  }
  db.exec(`
    DROP TABLE admin_log;
    ALTER TABLE admin_log_new RENAME TO admin_log;
  `);
}

function checkResult(db: Db, { changes, adminRows }: OldRows): void {
  const countRows = (table: "change_log" | "admin_log"): number =>
    db.prepare(`SELECT count(*) FROM ${table}`).pluck().get() as number;
  if (countRows("change_log") !== changes.length || countRows("admin_log") !== adminRows.length) {
    throw new Error("The upgrade changed the number of log rows");
  }
  const brokenReferences = db.pragma("foreign_key_check") as unknown[];
  if (brokenReferences.length > 0) {
    throw new Error("The upgrade left a reference that points at no row");
  }
}

export interface UpgradeOptions {
  /** Returns the current time as an ISO string; tests pass a fixed one. */
  clock?: () => string;
}

const defaultClock = (): string => new Date().toISOString();

/**
 * The schema step that makes both logs refer to names and devices by id. It must run inside a
 * transaction, as `applySchema` does, so that a throw leaves the database as it was.
 * Throws UpgradeBlockedError when a row cannot be converted.
 */
export function upgradeToIds(db: Db, options: UpgradeOptions = {}): void {
  const rows = readOldRows(db);
  const badRows = findBadRows(rows);
  if (badRows.length > 0) {
    throw new UpgradeBlockedError(badRows);
  }
  const now = (options.clock ?? defaultClock)();
  const names = addMissingNames(db, rows, now);
  rebuildDevices(db);
  const deviceIds = addRemovedDevices(db, pairDeviceEntries(rows, now));
  rebuildChangeLog(db, rows.changes, names);
  rebuildAdminLog(db, rows.adminRows, names, deviceIds);
  checkResult(db, rows);
}
