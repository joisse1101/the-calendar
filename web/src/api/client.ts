import {
  adminDeviceSchema,
  adminNameSchema,
  adminOverviewSchema,
  cameraDayBodySchema,
  cameraDaysBodySchema,
  changeLogEntrySchema,
  colourSchema,
  deviceSessionSchema,
  errorBodySchema,
  eventListBodySchema,
  eventSchema,
  type AdminDevice,
  type AdminName,
  type AdminOverview,
  type CalendarEvent,
  type CameraDayBody,
  type CameraDaysBody,
  type Colour,
  type ChangeLogEntry,
  type DeviceInput,
  type DeviceSession,
  type ErrorCode,
  type MeUpdate,
  type EventDelete,
  type EventInput,
  type EventUpdate,
  type NameInput,
  type NameUpdate,
  type SeriesTarget,
} from "@calendar/shared";
import { ApiError, NETWORK_FAILURE_STATUS, type ApiErrorCode } from "./errors";

const EVENTS_PATH = "/api/events";
const CHANGE_LOG_PATH = "/api/change-log";
const SESSION_PATH = "/api/device/session";
const ADMIN_PATH = "/api/admin";
const ME_PATH = "/api/me";
const CAMERA_PATH = "/api/camera";

/** Errors that mean the server no longer sees this device as the page does. */
const DEVICE_REFUSAL_CODES: readonly ApiErrorCode[] = [
  "device_unregistered",
  "device_blocked",
  "admin_required",
] satisfies ErrorCode[];

const refusalListeners = new Set<() => void>();

/**
 * Calls `listener` whenever a request is refused because this device is unregistered or blocked,
 * or has lost the admin right. Returns a function that stops the calls.
 */
export function onDeviceRefused(listener: () => void): () => void {
  refusalListeners.add(listener);
  return () => {
    refusalListeners.delete(listener);
  };
}

export interface DateRange {
  /** ISO date-time, start of the range. */
  from: string;
  /** ISO date-time, end of the range. */
  to: string;
}

/** Fields a caller supplies; the server takes the editor name from the device. */
export type EventFields = EventInput;
export type EventUpdateFields = EventUpdate;

async function readJson(response: Response): Promise<unknown> {
  try {
    return await response.json();
  } catch {
    return undefined;
  }
}

/** The 409 body carries the server's copy of the event as `current`. */
function readCurrent(body: unknown): CalendarEvent | undefined {
  if (typeof body !== "object" || body === null || !("current" in body)) {
    return undefined;
  }
  const parsed = eventSchema.safeParse(body.current);
  return parsed.success ? parsed.data : undefined;
}

/** The 409 `colour_taken` body carries the colours other names hold as `takenColours`. */
function readTakenColours(body: unknown): Colour[] | undefined {
  if (typeof body !== "object" || body === null || !("takenColours" in body)) {
    return undefined;
  }
  const parsed = colourSchema.array().safeParse(body.takenColours);
  return parsed.success ? parsed.data : undefined;
}

function readRetryAfter(response: Response): number | undefined {
  const header = response.headers.get("Retry-After");
  const seconds = header === null ? Number.NaN : Number(header);
  return Number.isFinite(seconds) ? seconds : undefined;
}

async function toApiError(response: Response): Promise<ApiError> {
  const body = await readJson(response);
  const parsed = errorBodySchema.safeParse(body);
  if (!parsed.success) {
    return new ApiError(response.status, "unknown", `Request failed with status ${response.status}`);
  }
  const { code, message } = parsed.data.error;
  return new ApiError(
    response.status,
    code,
    message,
    readCurrent(body),
    readRetryAfter(response),
    readTakenColours(body),
  );
}

async function request(path: string, init?: RequestInit): Promise<Response> {
  let response: Response;
  try {
    response = await globalThis.fetch(path, init);
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Network request failed";
    throw new ApiError(NETWORK_FAILURE_STATUS, "network", message);
  }
  if (!response.ok) {
    const error = await toApiError(response);
    if (DEVICE_REFUSAL_CODES.includes(error.code)) {
      refusalListeners.forEach((listener) => listener());
    }
    throw error;
  }
  return response;
}

/** Every write declares JSON, with or without a body; the server refuses it otherwise. */
function jsonInit(method: string, body?: unknown): RequestInit {
  return {
    method,
    headers: { "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  };
}

function eventPath(id: number): string {
  return `${EVENTS_PATH}/${id}`;
}

/** GET /api/events for the events that overlap `range`. */
export async function listEvents(range: DateRange): Promise<CalendarEvent[]> {
  const query = new URLSearchParams({ from: range.from, to: range.to });
  const response = await request(`${EVENTS_PATH}?${query.toString()}`);
  return eventListBodySchema.parse(await response.json()).events;
}

/**
 * GET /api/events/:id: the stored event, or with `occurrenceDate` that occurrence of a series.
 * Throws an ApiError with status 404 when it no longer exists.
 */
export async function getEvent(id: number, occurrenceDate?: string): Promise<CalendarEvent> {
  const query = occurrenceDate === undefined ? "" : `?${new URLSearchParams({ occurrenceDate }).toString()}`;
  const response = await request(`${eventPath(id)}${query}`);
  return eventSchema.parse(await response.json());
}

/** POST /api/events. */
export async function createEvent(input: EventFields): Promise<CalendarEvent> {
  const response = await request(EVENTS_PATH, jsonInit("POST", input));
  return eventSchema.parse(await response.json());
}

/** PUT /api/events/:id. `input.version` is the version the form was opened with. */
export async function updateEvent(id: number, input: EventUpdateFields): Promise<CalendarEvent> {
  const response = await request(eventPath(id), jsonInit("PUT", input));
  return eventSchema.parse(await response.json());
}

/**
 * DELETE /api/events/:id with the version the caller last saw. A series also needs the part of it
 * to delete.
 */
export async function deleteEvent(id: number, version: number, target: SeriesTarget = {}): Promise<void> {
  const body: EventDelete = { ...target, version };
  await request(eventPath(id), jsonInit("DELETE", body));
}

/**
 * GET /api/change-log: the newest entries first. `limit` caps how many come back and
 * `before` is an entry id: only older entries come back.
 */
export async function listChangeLog(limit?: number, before?: number): Promise<ChangeLogEntry[]> {
  const params = new URLSearchParams();
  if (limit !== undefined) params.set("limit", String(limit));
  if (before !== undefined) params.set("before", String(before));
  const query = params.size === 0 ? "" : `?${params.toString()}`;
  const response = await request(`${CHANGE_LOG_PATH}${query}`);
  const body: unknown = await response.json();
  if (typeof body !== "object" || body === null || !("entries" in body)) {
    throw new ApiError(response.status, "unknown", "Unexpected change log response");
  }
  return changeLogEntrySchema.array().parse(body.entries);
}

/**
 * GET /api/camera/items: the camera's files of one day (`date` is YYYY-MM-DD), or `{ state: "off" }`
 * when no feed is set up. Throws an ApiError with code `feed_unreadable` when the folder cannot be read.
 */
export async function getCameraDay(date: string): Promise<CameraDayBody> {
  const response = await request(`${CAMERA_PATH}/items?${new URLSearchParams({ date }).toString()}`);
  return cameraDayBodySchema.parse(await response.json());
}

/**
 * GET /api/camera/days: the dates from `from` to `to` (YYYY-MM-DD) that have footage, or
 * `{ state: "off" }` when no feed is set up. Throws like `getCameraDay`.
 */
export async function getCameraDays(from: string, to: string): Promise<CameraDaysBody> {
  const response = await request(`${CAMERA_PATH}/days?${new URLSearchParams({ from, to }).toString()}`);
  return cameraDaysBodySchema.parse(await response.json());
}

/** POST /api/device/session: this device's state. The answer sets or renews its identity cookie. */
export async function requestDeviceSession(): Promise<DeviceSession> {
  const response = await request(SESSION_PATH, jsonInit("POST"));
  return deviceSessionSchema.parse(await response.json());
}

/**
 * PATCH /api/me: renames this device's name and/or sets its colour, and returns the device's
 * registered state. Throws an ApiError with code `name_taken`, or `colour_taken` with
 * `takenColours`.
 */
export async function updateOwnProfile(
  update: MeUpdate,
): Promise<Extract<DeviceSession, { status: "registered" }>> {
  const response = await request(ME_PATH, jsonInit("PATCH", update));
  const state = deviceSessionSchema.parse(await response.json());
  if (state.status !== "registered") {
    throw new ApiError(response.status, "unknown", "Unexpected profile response");
  }
  return state;
}

/** GET /api/admin/overview: names with their devices, and the newest admin log entries. */
export async function getAdminOverview(): Promise<AdminOverview> {
  const response = await request(`${ADMIN_PATH}/overview`);
  return adminOverviewSchema.parse(await response.json());
}

/** POST /api/admin/names. Throws an ApiError with code `name_taken` for a name in use. */
export async function addName(input: NameInput): Promise<AdminName> {
  const response = await request(`${ADMIN_PATH}/names`, jsonInit("POST", input));
  return adminNameSchema.parse(await response.json());
}

/** PATCH /api/admin/names/:id with exactly one of `isAdmin` and `isDisabled`. */
export async function updateName(id: number, update: NameUpdate): Promise<AdminName> {
  const response = await request(`${ADMIN_PATH}/names/${id}`, jsonInit("PATCH", update));
  return adminNameSchema.parse(await response.json());
}

/**
 * POST /api/admin/devices. Throws an ApiError with code `code_invalid`, or `code_attempts`
 * with `retryAfter` once too many wrong codes were sent.
 */
export async function registerDevice(input: DeviceInput): Promise<AdminDevice> {
  const response = await request(`${ADMIN_PATH}/devices`, jsonInit("POST", input));
  return adminDeviceSchema.parse(await response.json());
}

/** DELETE /api/admin/devices/:id. */
export async function removeDevice(id: number): Promise<void> {
  await request(`${ADMIN_PATH}/devices/${id}`, jsonInit("DELETE"));
}
