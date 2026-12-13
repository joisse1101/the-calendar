import type {
  AdminAction,
  AdminDevice,
  AdminLogEntry,
  AdminName,
  AdminOverview,
  DeviceInput,
  NameInput,
  NameUpdate,
} from "@calendar/shared";
import type { Db } from "./db.js";
import {
  claimWaitingDevice,
  readRegisteredDevice,
  requireAdmin,
  type DeviceOptions,
  type RegisteredDevice,
} from "./devices.js";

export const ADMIN_LOG_LIMIT = 50;
export const MAX_WRONG_CODES = 10;
export const WRONG_CODE_WINDOW_MS = 10 * 60_000;

export class RecordNotFoundError extends Error {
  constructor(record: "Name" | "Device", id: number) {
    super(`${record} ${id} was not found`);
    this.name = "RecordNotFoundError";
  }
}

export class NameTakenError extends Error {
  constructor() {
    super("That name already exists");
    this.name = "NameTakenError";
  }
}

export class OwnNameError extends Error {
  constructor() {
    super("Another admin sets your access");
    this.name = "OwnNameError";
  }
}

export class NameUnavailableError extends Error {
  constructor() {
    super("nameId: must be a name that exists and is not disabled");
    this.name = "NameUnavailableError";
  }
}

export class CodeInvalidError extends Error {
  constructor() {
    super("No device is showing that code");
    this.name = "CodeInvalidError";
  }
}

export class CodeAttemptsError extends Error {
  constructor(readonly retryAfterSeconds: number) {
    super("Too many wrong codes, try again later");
    this.name = "CodeAttemptsError";
  }
}

/** Counts each admin device's wrong codes in memory, so a restart clears the count. */
export interface CodeAttempts {
  /** Seconds until the device may try again, or undefined when it may try now. */
  retryAfterSeconds: (deviceId: number, now: string) => number | undefined;
  recordWrongCode: (deviceId: number, now: string) => void;
}

export function createCodeAttempts(): CodeAttempts {
  /** Per device, the window that started at its first wrong code. */
  const windows = new Map<number, { count: number; endsAt: number }>();

  function currentWindow(deviceId: number, time: number) {
    const window = windows.get(deviceId);
    return window && window.endsAt > time ? window : undefined;
  }

  return {
    retryAfterSeconds: (deviceId, now) => {
      const time = Date.parse(now);
      const window = currentWindow(deviceId, time);
      if (!window || window.count < MAX_WRONG_CODES) {
        return undefined;
      }
      return Math.ceil((window.endsAt - time) / 1000);
    },
    recordWrongCode: (deviceId, now) => {
      const time = Date.parse(now);
      const window = currentWindow(deviceId, time) ?? {
        count: 0,
        endsAt: time + WRONG_CODE_WINDOW_MS,
      };
      windows.set(deviceId, { ...window, count: window.count + 1 });
    },
  };
}

interface NameRow {
  id: number;
  name: string;
  is_admin: number;
  is_disabled: number;
}

interface DeviceRow {
  id: number;
  name_id: number;
  label: string;
  last_seen_at: string | null;
}

const defaultClock = (): string => new Date().toISOString();

function toDevice(row: DeviceRow): AdminDevice {
  return { id: row.id, label: row.label, lastSeenAt: row.last_seen_at };
}

function toName(row: NameRow, devices: DeviceRow[]): AdminName {
  return {
    id: row.id,
    name: row.name,
    isAdmin: row.is_admin === 1,
    isDisabled: row.is_disabled === 1,
    devices: devices.filter((device) => device.name_id === row.id).map(toDevice),
  };
}

function findName(db: Db, id: number): NameRow | undefined {
  return db.prepare("SELECT * FROM names WHERE id = ?").get(id) as NameRow | undefined;
}

function listNames(db: Db): NameRow[] {
  return db.prepare("SELECT * FROM names ORDER BY id").all() as NameRow[];
}

function listRegisteredDevices(db: Db): DeviceRow[] {
  return db
    .prepare(
      "SELECT id, name_id, label, last_seen_at FROM devices WHERE name_id IS NOT NULL ORDER BY id",
    )
    .all() as DeviceRow[];
}

/** Every name with its devices, and the newest admin log entries. */
export function readOverview(db: Db): AdminOverview {
  const devices = listRegisteredDevices(db);
  const log = db
    .prepare("SELECT id, actor, action, target, at FROM admin_log ORDER BY id DESC LIMIT ?")
    .all(ADMIN_LOG_LIMIT) as AdminLogEntry[];
  return { names: listNames(db).map((row) => toName(row, devices)), log };
}

/**
 * Runs one admin change in a transaction that first re-reads the actor's right, so two admins
 * cannot both act on each other.
 */
function changeAsAdmin<T>(
  db: Db,
  actorDeviceId: number,
  options: DeviceOptions,
  change: (actor: RegisteredDevice, now: string) => T,
): T {
  const now = (options.clock ?? defaultClock)();
  return db.transaction(() => change(requireAdmin(readRegisteredDevice(db, actorDeviceId)), now))();
}

function writeLogRow(db: Db, entry: Omit<AdminLogEntry, "id">): void {
  db.prepare("INSERT INTO admin_log (actor, action, target, at) VALUES (?, ?, ?, ?)").run(
    entry.actor,
    entry.action,
    entry.target,
    entry.at,
  );
}

/** Adds a name. Throws NameTakenError when a stored name is the same apart from case. */
export function addName(
  db: Db,
  actorDeviceId: number,
  input: NameInput,
  options: DeviceOptions = {},
): AdminName {
  return changeAsAdmin(db, actorDeviceId, options, (actor, now) => {
    const wanted = input.name.toLowerCase();
    if (listNames(db).some((row) => row.name.toLowerCase() === wanted)) {
      throw new NameTakenError();
    }
    const result = db
      .prepare("INSERT INTO names (name, is_admin, created_at) VALUES (?, ?, ?)")
      .run(input.name, input.isAdmin ? 1 : 0, now);
    writeLogRow(db, { actor: actor.name, action: "name_added", target: input.name, at: now });
    return toName(findName(db, Number(result.lastInsertRowid)) as NameRow, []);
  });
}

interface FlagChange {
  column: "is_admin" | "is_disabled";
  value: number;
  action: AdminAction;
}

/** `update` holds exactly one of the two flags; the request schema sees to that. */
function toFlagChange(update: NameUpdate): FlagChange {
  if (update.isAdmin !== undefined) {
    const action = update.isAdmin ? "admin_given" : "admin_removed";
    return { column: "is_admin", value: Number(update.isAdmin), action };
  }
  const isDisabled = update.isDisabled === true;
  const action = isDisabled ? "name_disabled" : "name_enabled";
  return { column: "is_disabled", value: Number(isDisabled), action };
}

/**
 * Disables or enables a name, or gives or removes its admin right. A change to the state the
 * name already has writes nothing. Throws OwnNameError for an admin locking their own name out.
 */
export function updateName(
  db: Db,
  actorDeviceId: number,
  id: number,
  update: NameUpdate,
  options: DeviceOptions = {},
): AdminName {
  return changeAsAdmin(db, actorDeviceId, options, (actor, now) => {
    const row = findName(db, id);
    if (!row) {
      throw new RecordNotFoundError("Name", id);
    }
    const isLockingOut = update.isDisabled === true || update.isAdmin === false;
    if (id === actor.nameId && isLockingOut) {
      throw new OwnNameError();
    }
    const { column, value, action } = toFlagChange(update);
    if (row[column] !== value) {
      db.prepare(`UPDATE names SET ${column} = ? WHERE id = ?`).run(value, id);
      writeLogRow(db, { actor: actor.name, action, target: row.name, at: now });
    }
    return toName(findName(db, id) as NameRow, listRegisteredDevices(db));
  });
}

/**
 * Registers the waiting device that shows `input.code`. Only a code that no device is showing
 * counts toward the actor's limit of wrong codes.
 */
export function registerDevice(
  db: Db,
  actorDeviceId: number,
  input: DeviceInput,
  attempts: CodeAttempts,
  options: DeviceOptions = {},
): AdminDevice {
  return changeAsAdmin(db, actorDeviceId, options, (actor, now) => {
    const retryAfter = attempts.retryAfterSeconds(actor.id, now);
    if (retryAfter !== undefined) {
      throw new CodeAttemptsError(retryAfter);
    }
    const owner = findName(db, input.nameId);
    if (!owner || owner.is_disabled === 1) {
      throw new NameUnavailableError();
    }
    const device = claimWaitingDevice(db, input, now);
    if (!device) {
      attempts.recordWrongCode(actor.id, now);
      throw new CodeInvalidError();
    }
    const target = `${device.label} to ${owner.name}`;
    writeLogRow(db, { actor: actor.name, action: "device_registered", target, at: now });
    return device;
  });
}

/** Removes a registered device; it is a new device from its next request. */
export function removeDevice(
  db: Db,
  actorDeviceId: number,
  id: number,
  options: DeviceOptions = {},
): void {
  changeAsAdmin(db, actorDeviceId, options, (actor, now) => {
    const removed = db
      .prepare("DELETE FROM devices WHERE id = ? AND name_id IS NOT NULL RETURNING label")
      .get(id) as { label: string } | undefined;
    if (!removed) {
      throw new RecordNotFoundError("Device", id);
    }
    writeLogRow(db, { actor: actor.name, action: "device_removed", target: removed.label, at: now });
  });
}
