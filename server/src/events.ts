import {
  compareByStart,
  occurrenceEventOn,
  occurrenceEventsInRange,
  planEventCreate,
  planEventDelete,
  planEventUpdate,
  repeatRuleSchema,
  type CalendarEvent,
  type ChangeAction,
  type ChangeLogEntry,
  type EventDelete,
  type EventInput,
  type EventRecord,
  type EventUpdate,
  type SeriesRecord,
  type SeriesScope,
  type StoredEvent,
  type WriteRefusal,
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

/** A write that the stored event or the list of names does not allow; `field` is the bad one. */
export class RefusedError extends Error {
  constructor(field: string, reason: string) {
    super(`${field}: ${reason}`);
    this.name = "RefusedError";
  }
}

export class PeopleRefusedError extends RefusedError {
  constructor(reason: string) {
    super("people", reason);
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
  repeat_rule: string | null;
  local_start: number | null;
  local_end: number | null;
  updated_by: number | null;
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
  scope: SeriesScope | null;
  occurrence_date: string | null;
}

/** Who writes and when. */
interface Edit {
  editorId: number;
  at: string;
}

const CHANGE_LOG_QUERY = `
  SELECT c.id, c.event_id, n.name AS editor, c.action, c.event_title, c.at, c.scope, c.occurrence_date
  FROM change_log c JOIN names n ON n.id = c.editor_id`;

const defaultClock = (): string => new Date().toISOString();

function readPeople(db: Db, eventId: number): number[] {
  return db
    .prepare("SELECT name_id FROM event_people WHERE event_id = ? ORDER BY name_id")
    .pluck()
    .all(eventId) as number[];
}

function readRemoved(db: Db, eventId: number): string[] {
  return db
    .prepare("SELECT date FROM event_exceptions WHERE event_id = ? ORDER BY date")
    .pluck()
    .all(eventId) as string[];
}

function readNames(db: Db): { id: number; isDisabled: boolean }[] {
  const names = db.prepare("SELECT id, is_disabled FROM names").all() as { id: number; is_disabled: number }[];
  return names.map((name) => ({ id: name.id, isDisabled: name.is_disabled === 1 }));
}

/** Stores the list in place of what the event had; the caller has checked it. */
function writePeople(db: Db, eventId: number, people: readonly number[]): void {
  db.prepare("DELETE FROM event_people WHERE event_id = ?").run(eventId);
  const insert = db.prepare("INSERT INTO event_people (event_id, name_id) VALUES (?, ?)");
  for (const nameId of people) {
    insert.run(eventId, nameId);
  }
}

function writeRemoved(db: Db, eventId: number, removed: readonly string[]): void {
  db.prepare("DELETE FROM event_exceptions WHERE event_id = ?").run(eventId);
  const insert = db.prepare("INSERT INTO event_exceptions (event_id, date) VALUES (?, ?)");
  for (const date of removed) {
    insert.run(eventId, date);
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
    repeat: row.repeat_rule === null ? null : repeatRuleSchema.parse(JSON.parse(row.repeat_rule)),
    occurrenceDate: null,
    updatedBy: row.updated_by,
    version: row.version,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

/** The series a row with a rule holds. Every such row has a time zone and a local start. */
function toSeries(db: Db, row: EventRow, event: CalendarEvent): SeriesRecord {
  const { title, start, end, allDay, people, repeat } = event;
  return {
    title,
    start,
    end,
    allDay,
    people,
    repeat: repeat as NonNullable<typeof repeat>,
    timeZone: row.time_zone as string,
    removed: readRemoved(db, row.id),
    localStart: row.local_start as number,
    localEnd: row.local_end,
  };
}

function toStored(db: Db, row: EventRow): StoredEvent {
  const event = toEvent(db, row);
  return event.repeat === null ? { repeat: null, people: event.people } : toSeries(db, row, event);
}

function toChangeLogEntry(row: ChangeLogRow): ChangeLogEntry {
  return {
    id: row.id,
    eventId: row.event_id,
    editor: row.editor,
    action: row.action,
    eventTitle: row.event_title,
    at: row.at,
    scope: row.scope,
    occurrenceDate: row.occurrence_date,
  };
}

/** The columns of `events` that a record fills, by the names the statements use. */
function toColumns(record: EventRecord) {
  return {
    title: record.title,
    start: record.start,
    end: record.end,
    allDay: record.allDay ? 1 : 0,
    timeZone: record.timeZone,
    repeatRule: record.repeat === null ? null : JSON.stringify(record.repeat),
    localStart: record.localStart,
    localEnd: record.localEnd,
  };
}

/** Stores a new event at version 1 and returns its id. */
function insertEvent(db: Db, record: EventRecord, { editorId, at }: Edit): number {
  const result = db
    .prepare(
      `INSERT INTO events (title, start, end, all_day, time_zone, repeat_rule, local_start, local_end,
                           updated_by, version, created_at, updated_at)
       VALUES (@title, @start, @end, @allDay, @timeZone, @repeatRule, @localStart, @localEnd,
               @editorId, 1, @at, @at)`,
    )
    .run({ ...toColumns(record), editorId, at });
  const id = Number(result.lastInsertRowid);
  writePeople(db, id, record.people);
  writeRemoved(db, id, record.removed);
  return id;
}

/**
 * Stores the record over the event and raises its version. Without `edit` the last editor and the
 * updated time stay, as when dates are only taken out of a series.
 */
function writeEvent(db: Db, id: number, record: EventRecord, edit?: Edit): void {
  db.prepare(
    `UPDATE events
     SET title = @title, start = @start, end = @end, all_day = @allDay, time_zone = @timeZone,
         repeat_rule = @repeatRule, local_start = @localStart, local_end = @localEnd,
         updated_by = COALESCE(@editorId, updated_by), updated_at = COALESCE(@at, updated_at),
         version = version + 1
     WHERE id = @id`,
  ).run({ ...toColumns(record), id, editorId: edit?.editorId ?? null, at: edit?.at ?? null });
  writePeople(db, id, record.people);
  writeRemoved(db, id, record.removed);
}

function removeEvent(db: Db, id: number): void {
  db.prepare("DELETE FROM events WHERE id = ?").run(id);
  writePeople(db, id, []);
  writeRemoved(db, id, []);
}

function writeLogRow(
  db: Db,
  entry: {
    eventId: number;
    editorId: number;
    action: ChangeAction;
    title: string;
    at: string;
    scope?: SeriesScope | undefined;
    occurrenceDate?: string | undefined;
  },
): void {
  db.prepare(
    `INSERT INTO change_log (event_id, editor_id, action, event_title, at, scope, occurrence_date)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
  ).run(
    entry.eventId,
    entry.editorId,
    entry.action,
    entry.title,
    entry.at,
    entry.scope ?? null,
    entry.occurrenceDate ?? null,
  );
}

function refusedError({ field, reason }: WriteRefusal): RefusedError {
  return field === "people" ? new PeopleRefusedError(reason) : new RefusedError(field, reason);
}

function readRow(db: Db, id: number): EventRow | undefined {
  return db.prepare("SELECT * FROM events WHERE id = ?").get(id) as EventRow | undefined;
}

/** The row a write is for. Throws NotFoundError when absent, VersionConflictError when stale. */
function readRowAt(db: Db, id: number, version: number): EventRow {
  const row = readRow(db, id);
  if (!row) throw new NotFoundError(id);
  if (row.version !== version) throw new VersionConflictError(toEvent(db, row));
  return row;
}

/** The stored event: for a series its anchor, which need not be one of its dates. */
export function getEvent(db: Db, id: number): CalendarEvent | undefined {
  const row = readRow(db, id);
  return row ? toEvent(db, row) : undefined;
}

/** The occurrence of a series on `date`; undefined when there is none, or no series. */
export function getOccurrence(db: Db, id: number, date: string): CalendarEvent | undefined {
  const row = readRow(db, id);
  if (!row || row.repeat_rule === null) return undefined;
  const event = toEvent(db, row);
  return occurrenceEventOn(event, toSeries(db, row, event), date);
}

/**
 * The events and occurrences of series that overlap the range [from, to], ordered by start then id;
 * one without an end holds its start only.
 */
export function listEvents(db: Db, from: string, to: string): CalendarEvent[] {
  const oneOffs = db
    .prepare("SELECT * FROM events WHERE repeat_rule IS NULL AND start <= ? AND COALESCE(end, start) >= ?")
    .all(to, from) as EventRow[];
  const seriesRows = db
    .prepare("SELECT * FROM events WHERE repeat_rule IS NOT NULL AND start <= ?")
    .all(to) as EventRow[];
  const occurrences = seriesRows.flatMap((row) => {
    const event = toEvent(db, row);
    return occurrenceEventsInRange(event, toSeries(db, row, event), from, to);
  });
  return [...oneOffs.map((row) => toEvent(db, row)), ...occurrences].sort(compareByStart);
}

/**
 * Creates the event at version 1, its people and its "added" log row, under the name `editorId`,
 * in one transaction. Throws PeopleRefusedError or RefusedError.
 */
export function createEvent(
  db: Db,
  input: EventInput,
  editorId: number,
  options: EventOptions = {},
): CalendarEvent {
  const now = (options.clock ?? defaultClock)();
  return db.transaction((): CalendarEvent => {
    const plan = planEventCreate(input, readNames(db));
    if (!plan.ok) throw refusedError(plan);
    const id = insertEvent(db, plan.record, { editorId, at: now });
    writeLogRow(db, { eventId: id, editorId, action: "added", title: input.title, at: now });
    return getEvent(db, id) as CalendarEvent;
  })();
}

/**
 * Edits the event, or the part of a series that `input.scope` names, when `input.version` is its
 * current version. Answers the new event when the change made one, else the changed one.
 * Throws NotFoundError when absent, VersionConflictError when stale and then RefusedError.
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
    const row = readRowAt(db, id, input.version);
    // After the version check, so a stale edit is a clash whatever else is wrong with it.
    const plan = planEventUpdate(toStored(db, row), input, readNames(db));
    if (!plan.ok) throw refusedError(plan);

    const before = toEvent(db, row);
    const edit = { editorId, at: now };
    if (plan.series) {
      writeEvent(db, id, plan.series, plan.isSeriesEdited ? edit : undefined);
    } else {
      removeEvent(db, id);
    }
    const addedId = plan.added ? insertEvent(db, plan.added, edit) : undefined;
    const { scope, occurrenceDate, title } = input;
    writeLogRow(db, { eventId: id, editorId, action: "edited", title, at: now, scope, occurrenceDate });
    return getEvent(db, addedId ?? id) ?? emptiedSeries(before, input, edit);
  })();
}

/** The answer to a change that left a series no date, so that nothing of it is stored. */
function emptiedSeries(before: CalendarEvent, input: EventUpdate, { editorId, at }: Edit): CalendarEvent {
  const { title, start, end, allDay, timeZone, people, repeat } = input;
  const fields = { title, start, end, allDay, timeZone, people, repeat };
  return { ...before, ...fields, version: before.version + 1, updatedBy: editorId, updatedAt: at };
}

/**
 * Deletes the event, or the part of a series that `input.scope` names, when `input.version` is its
 * current version, and keeps its title in the "removed" log row. Throws NotFoundError,
 * VersionConflictError or RefusedError.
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
    const row = readRowAt(db, id, input.version);
    const plan = planEventDelete(toStored(db, row), input);
    if (!plan.ok) throw refusedError(plan);

    if (plan.series) {
      writeEvent(db, id, plan.series);
    } else {
      removeEvent(db, id);
    }
    const { scope, occurrenceDate } = input;
    writeLogRow(db, { eventId: id, editorId, action: "removed", title: row.title, at: now, scope, occurrenceDate });
  })();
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
