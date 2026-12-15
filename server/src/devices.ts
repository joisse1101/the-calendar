import { createHash, randomBytes, randomInt } from "node:crypto";
import type { Colour, DeviceSession } from "@calendar/shared";
import type { Db } from "./db.js";

const TOKEN_BYTES = 32;
export const CODE_LENGTH = 6;
/** Letters and digits without 0, O, 1, I and L, which are easy to confuse. */
export const CODE_ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
export const CODE_LIFETIME_MS = 10 * 60_000;
export const MAX_WAITING_DEVICES = 100;
const LAST_SEEN_INTERVAL_MS = 60_000;

export interface DeviceOptions {
  /** Returns the current time as an ISO string; tests pass a fixed one. */
  clock?: () => string;
}

/** A device that may use the calendar: registered, under a name that is not disabled. */
export interface RegisteredDevice {
  id: number;
  nameId: number;
  name: string;
  isAdmin: boolean;
}

export class DeviceUnregisteredError extends Error {
  constructor() {
    super("This device is not registered");
    this.name = "DeviceUnregisteredError";
  }
}

export class DeviceBlockedError extends Error {
  constructor() {
    super("The name on this device has been disabled");
    this.name = "DeviceBlockedError";
  }
}

export class AdminRequiredError extends Error {
  constructor() {
    super("Only an admin can do this");
    this.name = "AdminRequiredError";
  }
}

interface DeviceRow {
  id: number;
  name_id: number | null;
  code: string | null;
  code_expires_at: string | null;
  last_seen_at: string | null;
  name: string | null;
  is_admin: number | null;
  is_disabled: number | null;
}

const DEVICE_QUERY = `
  SELECT d.id, d.name_id, d.code, d.code_expires_at, d.last_seen_at, n.name, n.is_admin, n.is_disabled
  FROM devices d LEFT JOIN names n ON n.id = d.name_id`;

const defaultClock = (): string => new Date().toISOString();

export function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

/** Takes the place of a removed device's token hash. No SHA-256 hash can equal this text. */
export function removedTokenHash(id: number): string {
  return `removed-${id}`;
}

/** A typed code as it is stored: capitals, without hyphen or spaces. */
export function normalizeCode(typed: string): string {
  return typed.replace(/[\s-]/g, "").toUpperCase();
}

function findByToken(db: Db, token: string): DeviceRow | undefined {
  return db
    .prepare(`${DEVICE_QUERY} WHERE d.token_hash = ? AND d.removed_at IS NULL`)
    .get(hashToken(token)) as DeviceRow | undefined;
}

function touchLastSeen(db: Db, row: DeviceRow, now: string): void {
  const isRecent =
    row.last_seen_at !== null &&
    Date.parse(now) - Date.parse(row.last_seen_at) < LAST_SEEN_INTERVAL_MS;
  if (!isRecent) {
    db.prepare("UPDATE devices SET last_seen_at = ? WHERE id = ?").run(now, row.id);
  }
}

function toRegisteredDevice(row: DeviceRow | undefined): RegisteredDevice {
  if (!row || row.name_id === null || row.name === null) {
    throw new DeviceUnregisteredError();
  }
  if (row.is_disabled === 1) {
    throw new DeviceBlockedError();
  }
  return { id: row.id, nameId: row.name_id, name: row.name, isAdmin: row.is_admin === 1 };
}

/**
 * The registered device that holds `token`. Throws DeviceUnregisteredError or DeviceBlockedError.
 * It creates nothing; its only write is the last-seen time.
 */
export function authenticateDevice(
  db: Db,
  token: string | undefined,
  options: DeviceOptions = {},
): RegisteredDevice {
  const row = token ? findByToken(db, token) : undefined;
  if (row) {
    touchLastSeen(db, row, (options.clock ?? defaultClock)());
  }
  return toRegisteredDevice(row);
}

/** The device with this id as it is now, for a check inside a transaction. */
export function readRegisteredDevice(db: Db, id: number): RegisteredDevice {
  const row = db
    .prepare(`${DEVICE_QUERY} WHERE d.id = ? AND d.removed_at IS NULL`)
    .get(id) as DeviceRow | undefined;
  return toRegisteredDevice(row);
}

export function requireAdmin(device: RegisteredDevice): RegisteredDevice {
  if (!device.isAdmin) {
    throw new AdminRequiredError();
  }
  return device;
}

function createUnusedCode(db: Db): string {
  const isUsed = db.prepare("SELECT 1 FROM devices WHERE code = ?");
  let code: string;
  do {
    code = Array.from(
      { length: CODE_LENGTH },
      () => CODE_ALPHABET[randomInt(CODE_ALPHABET.length)],
    ).join("");
  } while (isUsed.get(code));
  return code;
}

function createExpiry(now: string): string {
  return new Date(Date.parse(now) + CODE_LIFETIME_MS).toISOString();
}

/** Stores a new waiting device, discarding the oldest waiting ones beyond the cap. */
function addWaitingDevice(db: Db, token: string, now: string): DeviceSession {
  db.prepare(
    `DELETE FROM devices WHERE id IN (
       SELECT id FROM devices WHERE name_id IS NULL AND removed_at IS NULL
       ORDER BY id DESC LIMIT -1 OFFSET ?
     )`,
  ).run(MAX_WAITING_DEVICES - 1);
  const code = createUnusedCode(db);
  const expiresAt = createExpiry(now);
  db.prepare(
    `INSERT INTO devices (token_hash, code, code_expires_at, last_seen_at, created_at)
     VALUES (?, ?, ?, ?, ?)`,
  ).run(hashToken(token), code, expiresAt, now, now);
  return { status: "pending", code, expiresAt };
}

/** The waiting device's code, replaced by a new one once it has expired. */
function readPendingSession(db: Db, row: DeviceRow, now: string): DeviceSession {
  if (row.code !== null && row.code_expires_at !== null && row.code_expires_at > now) {
    return { status: "pending", code: row.code, expiresAt: row.code_expires_at };
  }
  const code = createUnusedCode(db);
  const expiresAt = createExpiry(now);
  db.prepare("UPDATE devices SET code = ?, code_expires_at = ? WHERE id = ?").run(
    code,
    expiresAt,
    row.id,
  );
  return { status: "pending", code, expiresAt };
}

function toSession(db: Db, row: DeviceRow, now: string): DeviceSession {
  if (row.name_id === null || row.name === null) {
    return readPendingSession(db, row, now);
  }
  if (row.is_disabled === 1) {
    return { status: "blocked" };
  }
  const names = db.prepare(`SELECT n.id, n.name, n.is_disabled, c.colour AS colour
       FROM names n
       LEFT JOIN names_to_colours nc ON nc.name_id = n.id
       LEFT JOIN colours c ON c.colour_id = nc.colour_id
       ORDER BY n.id`).all() as {
    id: number;
    name: string;
    is_disabled: number;
    colour: Colour | null;
  }[];
  return {
    status: "registered",
    nameId: row.name_id,
    name: row.name,
    isAdmin: row.is_admin === 1,
    names: names.map((entry) => ({
      id: entry.id,
      name: entry.name,
      isDisabled: entry.is_disabled === 1,
      colour: entry.colour,
    })),
  };
}

/**
 * The state of the device that holds `token`. A missing or unknown token is replaced by a new one
 * with a new waiting device, so a client never chooses its own.
 */
export function readDeviceSession(
  db: Db,
  token: string | undefined,
  options: DeviceOptions = {},
): { token: string; session: DeviceSession } {
  const now = (options.clock ?? defaultClock)();
  return db.transaction((): { token: string; session: DeviceSession } => {
    if (token) {
      const row = findByToken(db, token);
      if (row) {
        touchLastSeen(db, row, now);
        return { token, session: toSession(db, row, now) };
      }
    }
    const newToken = randomBytes(TOKEN_BYTES).toString("base64url");
    return { token: newToken, session: addWaitingDevice(db, newToken, now) };
  })();
}

/**
 * Registers the waiting device that shows `code`, if the code has not expired, and uses the code
 * up. Returns the device, or undefined when no device shows that code.
 */
export function claimWaitingDevice(
  db: Db,
  claim: { code: string; label: string; nameId: number },
  now: string,
): { id: number; label: string; lastSeenAt: string | null } | undefined {
  return db
    .prepare(
      `UPDATE devices SET name_id = ?, label = ?, code = NULL, code_expires_at = NULL
       WHERE code = ? AND code_expires_at > ?
       RETURNING id, label, last_seen_at AS lastSeenAt`,
    )
    .get(claim.nameId, claim.label, normalizeCode(claim.code), now) as
    | { id: number; label: string; lastSeenAt: string | null }
    | undefined;
}
