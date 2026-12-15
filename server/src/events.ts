import {
  normalisePeople,
  type CalendarEvent,
  type ChangeAction,
  type ChangeLogEntry,
  type EventDelete,
  type EventInput,
  type EventUpdate,
} from "@calendar/shared";
import type { Db } from "./db.js";

export const DEFAULT_LOG_LIMIT = 50;
export const MAX_LOG_LIMIT = 200;

export interface EventOptions {
  /** Returns the current time as an ISO string; tests pass a fixed one. */
  clock?: () => string;
}

export class NotFoundError extends Error {
  constructor(readonly eventId: number) {
    super(`Event ${eventId} was not found`);
    this.name = "NotFoundError";
  }
}

export class VersionConflictError extends Error {
  constructor(readonly current: CalendarEvent) {
    super(`Event ${current.id} is at version ${current.version}`);
    this.name = "VersionConflictError";
  }
}

export class PeopleRefusedError extends Error {
  constructor(reason: string) {
    super(`people: ${reason}`);
    this.name = "PeopleRefusedError";
  }
}

interface EventRow {
  id: number;
  title: string;
  start: string;
  end: string | null;
  time_zone: string | null;
  all_day: number;
  version: number;
  created_at: string;
  updated_at: string;
}

interface ChangeLogRow {
  id: number;
  event_id: number;
  editor: string;
  action: ChangeAction;
  event_title: string;
  at: string;
}

const CHANGE_LOG_QUERY = `
  SELECT c.id, c.event_id, n.name AS editor, c.action, c.event_title, c.at
  FROM change_log c JOIN names n ON n.id = c.editor_id`;

const defaultClock = (): string => new Date().toISOString();

function readPeople(db: Db, eventId: number): number[] {
  return db
    .prepare("SELECT name_id FROM event_people WHERE event_id = ? ORDER BY name_id")
    .pluck()
    .all(eventId) as number[];
}

function deletePeople(db: Db, eventId: number): void {
  db.prepare("DELETE FROM event_people WHERE event_id = ?").run(eventId);
}

/**
 * Stores who the event is for in place of what it had, by the rule of `normalisePeople`. Throws
 * PeopleRefusedError, so call it inside the write's transaction.
 */
function writePeople(db: Db, eventId: number, submitted: readonly number[]): void {
  const names = db.prepare("SELECT id, is_disabled FROM names").all() as {
    id: number;
    is_disabled: number;
  }[];
  const result = normalisePeople(
    submitted,
    readPeople(db, eventId),
    names.map((name) => ({ id: name.id, isDisabled: name.is_disabled === 1 })),
  );
  if (!result.ok) {
    throw new PeopleRefusedError(result.reason);
  }
  deletePeople(db, eventId);
  const insert = db.prepare("INSERT INTO event_people (event_id, name_id) VALUES (?, ?)");
  for (const nameId of result.people) {
    insert.run(eventId, nameId);
  }
}

function toEvent(db: Db, row: EventRow): CalendarEvent {
  return {
    id: row.id,
    title: row.title,
    start: row.start,
    end: row.end,
    allDay: row.all_day === 1,
    timeZone: row.time_zone,
    people: readPeople(db, row.id),
    version: row.version,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function toChangeLogEntry(row: ChangeLogRow): ChangeLogEntry {
  return {
    id: row.id,
    eventId: row.event_id,
    editor: row.editor,
    action: row.action,
    eventTitle: row.event_title,
    at: row.at,
  };
}

function writeLogRow(
  db: Db,
  entry: { eventId: number; editorId: number; action: ChangeAction; title: string; at: string },
): void {
  db.prepare(
    `INSERT INTO change_log (event_id, editor_id, action, event_title, at) VALUES (?, ?, ?, ?, ?)`,
  ).run(entry.eventId, entry.editorId, entry.action, entry.title, entry.at);
}

export function getEvent(db: Db, id: number): CalendarEvent | undefined {
  const row = db.prepare("SELECT * FROM events WHERE id = ?").get(id) as EventRow | undefined;
  return row ? toEvent(db, row) : undefined;
}

/** Events that overlap the range [from, to], ordered by start; one without an end holds its start only. */
export function listEvents(db: Db, from: string, to: string): CalendarEvent[] {
  const rows = db
    .prepare("SELECT * FROM events WHERE start <= ? AND COALESCE(end, start) >= ? ORDER BY start, id")
    .all(to, from) as EventRow[];
  return rows.map((row) => toEvent(db, row));
}

/**
 * Creates the event at version 1, its people and its "added" log row, under the name `editorId`,
 * in one transaction. Throws PeopleRefusedError.
 */
export function createEvent(
  db: Db,
  input: EventInput,
  editorId: number,
  options: EventOptions = {},
): CalendarEvent {
  const now = (options.clock ?? defaultClock)();
  return db.transaction((): CalendarEvent => {
    const result = db
      .prepare(
        `INSERT INTO events (title, start, end, all_day, time_zone, version, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, 1, ?, ?)`,
      )
      .run(input.title, input.start, input.end, input.allDay ? 1 : 0, input.timeZone, now, now);
    const id = Number(result.lastInsertRowid);
    writePeople(db, id, input.people);
    writeLogRow(db, { eventId: id, editorId, action: "added", title: input.title, at: now });
    return getEvent(db, id) as CalendarEvent;
  })();
}

/**
 * Edits the event when `input.version` is its current version.
 * Throws NotFoundError when absent, VersionConflictError when stale and then
 * PeopleRefusedError.
 */
export function updateEvent(
  db: Db,
  id: number,
  input: EventUpdate,
  editorId: number,
  options: EventOptions = {},
): CalendarEvent {
  const now = (options.clock ?? defaultClock)();
  return db.transaction((): CalendarEvent => {
    const result = db
      .prepare(
        `UPDATE events
         SET title = ?, start = ?, end = ?, all_day = ?, time_zone = ?,
             version = version + 1, updated_at = ?
         WHERE id = ? AND version = ?`,
      )
      .run(input.title, input.start, input.end, input.allDay ? 1 : 0, input.timeZone, now, id, input.version);
    if (result.changes === 0) {
      throw conflictOrNotFound(db, id);
    }
    // After the version check, so a stale edit is a clash whatever its people.
    writePeople(db, id, input.people);
    writeLogRow(db, { eventId: id, editorId, action: "edited", title: input.title, at: now });
    return getEvent(db, id) as CalendarEvent;
  })();
}

/**
 * Deletes the event when `input.version` is its current version and keeps its title
 * in the "removed" log row. Throws NotFoundError or VersionConflictError.
 */
export function deleteEvent(
  db: Db,
  id: number,
  input: EventDelete,
  editorId: number,
  options: EventOptions = {},
): void {
  const now = (options.clock ?? defaultClock)();
  db.transaction((): void => {
    const existing = getEvent(db, id);
    if (!existing) {
      throw new NotFoundError(id);
    }
    const result = db
      .prepare("DELETE FROM events WHERE id = ? AND version = ?")
      .run(id, input.version);
    if (result.changes === 0) {
      throw new VersionConflictError(existing);
    }
    deletePeople(db, id);
    writeLogRow(db, { eventId: id, editorId, action: "removed", title: existing.title, at: now });
  })();
}

function conflictOrNotFound(db: Db, id: number): Error {
  const current = getEvent(db, id);
  return current ? new VersionConflictError(current) : new NotFoundError(id);
}

/** Newest first. `before` is an exclusive log id; `limit` is clamped to 1..MAX_LOG_LIMIT. */
export function listChangeLog(
  db: Db,
  options: { limit?: number; before?: number } = {},
): ChangeLogEntry[] {
  const limit = Math.min(Math.max(options.limit ?? DEFAULT_LOG_LIMIT, 1), MAX_LOG_LIMIT);
  const rows =
    options.before === undefined
      ? (db
          .prepare(`${CHANGE_LOG_QUERY} ORDER BY c.id DESC LIMIT ?`)
          .all(limit) as ChangeLogRow[])
      : (db
          .prepare(`${CHANGE_LOG_QUERY} WHERE c.id < ? ORDER BY c.id DESC LIMIT ?`)
          .all(options.before, limit) as ChangeLogRow[]);
  return rows.map(toChangeLogEntry);
}
