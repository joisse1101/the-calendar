import {
  changeLogEntrySchema,
  errorBodySchema,
  eventListBodySchema,
  eventSchema,
  type CalendarEvent,
  type ChangeLogEntry,
  type EventDelete,
  type EventInput,
  type EventUpdate,
} from "@calendar/shared";
import { getEditorName } from "../lib/editor";
import { ApiError, NETWORK_FAILURE_STATUS } from "./errors";

const EVENTS_PATH = "/api/events";
const CHANGE_LOG_PATH = "/api/change-log";


export interface DateRange {
  /** ISO date-time, start of the range. */
  from: string;
  /** ISO date-time, end of the range. */
  to: string;
}

/** Fields a caller supplies; the client adds `editor`. */
export type EventFields = Omit<EventInput, "editor">;
export type EventUpdateFields = Omit<EventUpdate, "editor">;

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

async function toApiError(response: Response): Promise<ApiError> {
  const body = await readJson(response);
  const parsed = errorBodySchema.safeParse(body);
  if (!parsed.success) {
    return new ApiError(response.status, "unknown", `Request failed with status ${response.status}`);
  }
  const { code, message } = parsed.data.error;
  return new ApiError(response.status, code, message, readCurrent(body));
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
    throw await toApiError(response);
  }
  return response;
}

function jsonInit(method: string, body: unknown): RequestInit {
  return {
    method,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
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

/** GET /api/events/:id. Throws an ApiError with status 404 when the event no longer exists. */
export async function getEvent(id: number): Promise<CalendarEvent> {
  const response = await request(eventPath(id));
  return eventSchema.parse(await response.json());
}

/** POST /api/events. Sends the editor name from getEditorName(). */
export async function createEvent(input: EventFields): Promise<CalendarEvent> {
  const response = await request(EVENTS_PATH, jsonInit("POST", { ...input, editor: getEditorName() }));
  return eventSchema.parse(await response.json());
}

/** PUT /api/events/:id. `input.version` is the version the form was opened with. */
export async function updateEvent(id: number, input: EventUpdateFields): Promise<CalendarEvent> {
  const response = await request(eventPath(id), jsonInit("PUT", { ...input, editor: getEditorName() }));
  return eventSchema.parse(await response.json());
}

/** DELETE /api/events/:id with the version the caller last saw. */
export async function deleteEvent(id: number, version: number): Promise<void> {
  const body: EventDelete & { editor: string } = { version, editor: getEditorName() };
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
