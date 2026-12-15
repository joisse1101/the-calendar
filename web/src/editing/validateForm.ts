import { eventInputSchema, isTimeZone, TITLE_MAX_LENGTH, type CalendarEvent } from "@calendar/shared";
import type { EventFields } from "../api/client";
import { addDays } from "../lib/calendarDates";
import { toDayKey } from "../lib/groupByDay";
import { inputsToDate, isoToDateInput, isoToTimeInput } from "./localDateTime";

export interface FormValues {
  title: string;
  /** Date input value, local. */
  date: string;
  /** Time input value, local; not used while `allDay` is on. */
  time: string;
  allDay: boolean;
  /** Name ids; empty means Everyone. */
  people: number[];
}

/** The saved event being edited, whose length the new times keep. */
export type OriginalRange = Pick<CalendarEvent, "start" | "end" | "allDay" | "timeZone">;

export type FormField = "title" | "date" | "time";
export type FormErrors = Partial<Record<FormField, string>>;

export type Validation = { ok: true; fields: EventFields } | { ok: false; errors: FormErrors };

const DAY_MS = 24 * 3_600_000;
/** Sent when the browser names no usable time zone. */
const FALLBACK_TIME_ZONE = "UTC";

const MISSING_TITLE = "Give the event a title.";
const MISSING_DATE = "Pick a date.";
const MISSING_TIME = "Pick a time.";

/** Calendar days from one local day to another; counted in UTC so a clock change does not matter. */
function daysBetween(from: Date, to: Date): number {
  const day = (date: Date) => Date.UTC(date.getFullYear(), date.getMonth(), date.getDate());
  return Math.round((day(to) - day(from)) / DAY_MS);
}

/** How many days the event reaches past its first one; an end at midnight belongs to the day before. */
function daySpan(originalStart: string, originalEnd: string): number {
  const start = new Date(originalStart);
  const end = new Date(originalEnd);
  const isMidnightEnd = end > start && end.getHours() === 0 && end.getMinutes() === 0;
  return Math.max(0, daysBetween(start, isMidnightEnd ? addDays(end, -1) : end));
}

/**
 * All day starts at 00:00 of the date and ends at 23:59 of the last day, keeping the number of days
 * of the original. Without an original end there is no end.
 */
function allDayRange(date: string, original: OriginalRange | undefined) {
  const start = inputsToDate(date);
  if (!start) return undefined;
  if (!original?.end) return { start, end: null };
  const last = addDays(start, daySpan(original.start, original.end));
  const end = new Date(last.getFullYear(), last.getMonth(), last.getDate(), 23, 59);
  return { start, end };
}

/** The end that keeps the length of a timed original, unless it would not be later on the start's day. */
function keptEnd(start: Date, original: OriginalRange | undefined): Date | null {
  if (!original?.end) return null;
  const end = new Date(start.getTime() + Date.parse(original.end) - Date.parse(original.start));
  return end > start && toDayKey(end) === toDayKey(start) ? end : null;
}

/** A timed event has an end only when a timed original had one. */
function timedRange(date: string, time: string, original: OriginalRange | undefined) {
  const timed = original && !original.allDay ? original : undefined;
  // An untouched start is sent as it was, which also keeps the right hour where clocks repeat one.
  const isUntouched = timed && date === isoToDateInput(timed.start) && time === isoToTimeInput(timed.start);
  const start = isUntouched ? new Date(timed.start) : inputsToDate(date, time);
  if (!start) return undefined;
  return { start, end: keptEnd(start, timed) };
}

function browserTimeZone(): string {
  const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  return zone && isTimeZone(zone) ? zone : FALLBACK_TIME_ZONE;
}

/** Whether the date and time fields still say what the original does. */
function isSameWhen(values: FormValues, original: OriginalRange): boolean {
  if (values.allDay !== original.allDay || values.date !== isoToDateInput(original.start)) return false;
  return values.allDay || values.time === isoToTimeInput(original.start);
}

/**
 * The start, end and time zone to send. An edit that moves nothing sends the stored ones, so that
 * a rename from another time zone does not shift the event.
 */
function whenToSend(values: FormValues, original: OriginalRange | undefined) {
  if (original?.timeZone && isSameWhen(values, original)) {
    return { start: original.start, end: original.end, timeZone: original.timeZone };
  }
  const range = values.allDay ? allDayRange(values.date, original) : timedRange(values.date, values.time, original);
  if (!range) return undefined;
  return {
    start: range.start.toISOString(),
    end: range.end?.toISOString() ?? null,
    timeZone: browserTimeZone(),
  };
}

function requiredErrors(values: FormValues): FormErrors {
  const errors: FormErrors = {};
  if (!values.title.trim()) errors.title = MISSING_TITLE;
  if (!inputsToDate(values.date)) errors.date = MISSING_DATE;
  if (!values.allDay && !inputsToDate("2000-01-01", values.time)) errors.time = MISSING_TIME;
  return errors;
}

/**
 * Checks the form values (required fields first, then the shared event schema) and derives the
 * start, end and time zone. `original` is the event being edited, if any.
 */
export function validateForm(values: FormValues, original?: OriginalRange): Validation {
  const errors = requiredErrors(values);
  const when = whenToSend(values, original);
  if (Object.keys(errors).length > 0 || !when) return { ok: false, errors };

  const parsed = eventInputSchema.safeParse({
    title: values.title.trim(),
    ...when,
    allDay: values.allDay,
    people: values.people,
  });
  if (parsed.success) {
    const { title, start, end, allDay, timeZone, people } = parsed.data;
    return { ok: true, fields: { title, start, end, allDay, timeZone, people } };
  }

  for (const issue of parsed.error.issues) {
    const field = issue.path[0];
    if (field === "title") errors.title = `Title must be at most ${TITLE_MAX_LENGTH} characters`;
    else errors.date = MISSING_DATE;
  }
  return { ok: false, errors };
}
