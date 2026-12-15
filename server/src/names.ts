import { COLOUR_IDS } from "@calendar/shared";
import type {
  AdminAction,
  AdminDevice,
  AdminLogEntry,
  AdminName,
  AdminOverview,
  Colour,
  DeviceInput,
  MeUpdate,
  NameInput,
  NameUpdate,
} from "@calendar/shared";
import type { Db } from "./db.js";
import {
  claimWaitingDevice,
  readRegisteredDevice,
  removedTokenHash,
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

export class ColourTakenError extends Error {
  /** The colours held by other names, so a client can refresh its picker. */
  constructor(readonly takenColours: Colour[]) {
    super("That colour is already taken");
    this.name = "ColourTakenError";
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
  colour: Colour | null;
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
    colour: row.colour,
    devices: devices.filter((device) => device.name_id === row.id).map(toDevice),
  };
}

/** A name with its colour, read through the pairing table. */
const NAME_SELECT = `SELECT n.id, n.name, n.is_admin, n.is_disabled, c.colour AS colour
  FROM names n
  LEFT JOIN names_to_colours nc ON nc.name_id = n.id
  LEFT JOIN colours c ON c.colour_id = nc.colour_id`;

function findName(db: Db, id: number): NameRow | undefined {
  return db
    .prepare(`${NAME_SELECT} WHERE n.id = ?`)
    .get(id) as NameRow | undefined;
}

function listNames(db: Db): NameRow[] {
  return db.prepare(`${NAME_SELECT} ORDER BY n.id`).all() as NameRow[];
}

function listRegisteredDevices(db: Db): DeviceRow[] {
  return db
    .prepare(
      `SELECT id, name_id, label, last_seen_at FROM devices
       WHERE name_id IS NOT NULL AND removed_at IS NULL ORDER BY id`,
    )
    .all() as DeviceRow[];
}

/** The newest entries, with `actor` and `target` as text looked up from their ids. */
function listAdminLog(db: Db): AdminLogEntry[] {
  return db
    .prepare(
      `SELECT l.id, actor.name AS actor, l.action,
         CASE l.action
           WHEN 'device_registered' THEN device.label || ' to ' || owner.name
           WHEN 'device_removed' THEN device.label
           WHEN 'name_renamed' THEN l.old_name || ' to ' || l.new_name
           ELSE target.name
         END AS target,
         l.at
       FROM admin_log l
       JOIN names actor ON actor.id = l.actor_id
       LEFT JOIN names target ON target.id = l.target_name_id
       LEFT JOIN devices device ON device.id = l.target_device_id
       LEFT JOIN names owner ON owner.id = device.name_id
       ORDER BY l.id DESC LIMIT ?`,
    )
    .all(ADMIN_LOG_LIMIT) as AdminLogEntry[];
}

/** Every name with its devices, and the newest admin log entries. */
export function readOverview(db: Db): AdminOverview {
  const devices = listRegisteredDevices(db);
  return { names: listNames(db).map((row) => toName(row, devices)), log: listAdminLog(db) };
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

/** What an admin action was done to: a device for the two device actions, else a name. */
type LogTarget = { nameId: number } | { deviceId: number };

function writeLogRow(
  db: Db,
  entry: {
    actorId: number;
    action: AdminAction;
    target: LogTarget;
    at: string;
    /** Only for `name_renamed`. */
    rename?: { oldName: string; newName: string };
  },
): void {
  const targetNameId = "nameId" in entry.target ? entry.target.nameId : null;
  const targetDeviceId = "deviceId" in entry.target ? entry.target.deviceId : null;
  db.prepare(
    `INSERT INTO admin_log (actor_id, action, target_name_id, target_device_id, at, old_name, new_name)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
  ).run(
    entry.actorId,
    entry.action,
    targetNameId,
    targetDeviceId,
    entry.at,
    entry.rename?.oldName ?? null,
    entry.rename?.newName ?? null,
  );
}

/** The colours held by names other than `exceptId`. */
function listTakenColours(db: Db, exceptId = 0): Colour[] {
  const rows = db
    .prepare(
      `SELECT c.colour FROM names_to_colours nc JOIN colours c ON c.colour_id = nc.colour_id
       WHERE nc.name_id <> ?`,
    )
    .pluck()
    .all(exceptId) as Colour[];
  return COLOUR_IDS.filter((colour) => rows.includes(colour));
}

/** Pairs a name with a colour, replacing its earlier pairing. The UNIQUE colour_id is the backstop. */
function setColour(db: Db, nameId: number, colour: Colour): void {
  db.prepare(
    `INSERT INTO names_to_colours (name_id, colour_id)
     SELECT ?, colour_id FROM colours WHERE colour = ?
     ON CONFLICT (name_id) DO UPDATE SET colour_id = excluded.colour_id`,
  ).run(nameId, colour);
}

/** The first colour in the default order that no name holds, or null when all twelve are held. */
function firstFreeColour(db: Db): Colour | null {
  const taken = listTakenColours(db);
  return COLOUR_IDS.find((colour) => !taken.includes(colour)) ?? null;
}

/** Whether another name than `exceptId` is the same as `name` apart from case. */
function isNameTaken(db: Db, name: string, exceptId = 0): boolean {
  const wanted = name.toLowerCase();
  return listNames(db).some((row) => row.id !== exceptId && row.name.toLowerCase() === wanted);
}

/**
 * Adds a name with the first free colour. Throws NameTakenError when a stored name is the same
 * apart from case.
 */
export function addName(
  db: Db,
  actorDeviceId: number,
  input: NameInput,
  options: DeviceOptions = {},
): AdminName {
  return changeAsAdmin(db, actorDeviceId, options, (actor, now) => {
    if (isNameTaken(db, input.name)) {
      throw new NameTakenError();
    }
    const result = db
      .prepare("INSERT INTO names (name, is_admin, created_at) VALUES (?, ?, ?)")
      .run(input.name, input.isAdmin ? 1 : 0, now);
    const id = Number(result.lastInsertRowid);
    const colour = firstFreeColour(db);
    if (colour !== null) {
      setColour(db, id, colour);
    }
    writeLogRow(db, { actorId: actor.nameId, action: "name_added", target: { nameId: id }, at: now });
    return toName(findName(db, id) as NameRow, []);
  });
}

/**
 * Renames the device's own name and sets its colour, in one transaction, so a refused colour also
 * leaves the name alone. A rename is logged with both names; unchanged values write nothing.
 * Throws NameTakenError or ColourTakenError, and the device errors when the name is disabled.
 */
export function updateOwnProfile(
  db: Db,
  deviceId: number,
  update: MeUpdate,
  options: DeviceOptions = {},
): void {
  const now = (options.clock ?? defaultClock)();
  db.transaction(() => {
    const { nameId } = readRegisteredDevice(db, deviceId);
    const row = findName(db, nameId) as NameRow;
    if (update.colour !== undefined && listTakenColours(db, nameId).includes(update.colour)) {
      throw new ColourTakenError(listTakenColours(db, nameId));
    }
    if (update.name !== undefined && update.name !== row.name) {
      if (isNameTaken(db, update.name, nameId)) {
        throw new NameTakenError();
      }
      db.prepare("UPDATE names SET name = ? WHERE id = ?").run(update.name, nameId);
      const rename = { oldName: row.name, newName: update.name };
      writeLogRow(db, { actorId: nameId, action: "name_renamed", target: { nameId }, at: now, rename });
    }
    if (update.colour !== undefined) {
      setColour(db, nameId, update.colour);
    }
  })();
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
      writeLogRow(db, { actorId: actor.nameId, action, target: { nameId: id }, at: now });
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
    const target = { deviceId: device.id };
    writeLogRow(db, { actorId: actor.nameId, action: "device_registered", target, at: now });
    return device;
  });
}

/**
 * Removes a registered device; it is a new device from its next request. The row is kept, marked
 * as removed, for the log entries that name it.
 */
export function removeDevice(
  db: Db,
  actorDeviceId: number,
  id: number,
  options: DeviceOptions = {},
): void {
  changeAsAdmin(db, actorDeviceId, options, (actor, now) => {
    const removed = db
      .prepare(
        `UPDATE devices SET removed_at = ?, token_hash = ?
         WHERE id = ? AND name_id IS NOT NULL AND removed_at IS NULL`,
      )
      .run(now, removedTokenHash(id), id);
    if (removed.changes === 0) {
      throw new RecordNotFoundError("Device", id);
    }
    const target = { deviceId: id };
    writeLogRow(db, { actorId: actor.nameId, action: "device_removed", target, at: now });
  });
}
