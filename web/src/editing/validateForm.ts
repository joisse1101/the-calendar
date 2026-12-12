import { eventInputSchema, TITLE_MAX_LENGTH, type CalendarEvent } from "@calendar/shared";
import type { EventFields } from "../api/client";
import { addDays } from "../lib/calendarDates";
import { inputsToDate, isoToDateInput, isoToTimeInput } from "./localDateTime";

export interface FormValues {
  title: string;
  category: string;
  /** Date input value, local. */
  date: string;
  /** Time input value, local; not used while `allDay` is on. */
  time: string;
  allDay: boolean;
}

/** The saved event being edited, whose length the new times keep. */
export type OriginalRange = Pick<CalendarEvent, "start" | "end" | "allDay">;

export type FormField = "title" | "category" | "date" | "time";
export type FormErrors = Partial<Record<FormField, string>>;

export type Validation = { ok: true; fields: EventFields } | { ok: false; errors: FormErrors };

const HOUR_MS = 3_600_000;
const DAY_MS = 24 * HOUR_MS;

const MISSING_TITLE = "Give the event a title.";
const MISSING_DATE = "Pick a date.";
const MISSING_TIME = "Pick a time.";

/** Calendar days from one local day to another; counted in UTC so a clock change does not matter. */
function daysBetween(from: Date, to: Date): number {
  const day = (date: Date) => Date.UTC(date.getFullYear(), date.getMonth(), date.getDate());
  return Math.round((day(to) - day(from)) / DAY_MS);
}

/** How many days the event reaches past its first one; an end at midnight belongs to the day before. */
function daySpan(original: OriginalRange): number {
  const start = new Date(original.start);
  const end = new Date(original.end);
  const isMidnightEnd = end > start && end.getHours() === 0 && end.getMinutes() === 0;
  return Math.max(0, daysBetween(start, isMidnightEnd ? addDays(end, -1) : end));
}

/** All day runs from 00:00 of the date to 23:59 of the last day, keeping the number of days. */
function allDayRange(date: string, original: OriginalRange | undefined) {
  const start = inputsToDate(date);
  if (!start) return undefined;
  const last = addDays(start, original ? daySpan(original) : 0);
  const end = new Date(last.getFullYear(), last.getMonth(), last.getDate(), 23, 59);
  return { start, end };
}

/** A timed event keeps the length of a timed original; otherwise it lasts an hour. */
function timedRange(date: string, time: string, original: OriginalRange | undefined) {
  const timed = original && !original.allDay ? original : undefined;
  // An untouched start is sent as it was, which also keeps the right hour where clocks repeat one.
  const isUntouched = timed && date === isoToDateInput(timed.start) && time === isoToTimeInput(timed.start);
  const start = isUntouched ? new Date(timed.start) : inputsToDate(date, time);
  if (!start) return undefined;
  const length = timed ? Date.parse(timed.end) - Date.parse(timed.start) : HOUR_MS;
  return { start, end: new Date(start.getTime() + length) };
}

function requiredErrors(values: FormValues): FormErrors {
  const errors: FormErrors = {};
  if (!values.title.trim()) errors.title = MISSING_TITLE;
  if (!values.category) errors.category = "Choose a category";
  if (!inputsToDate(values.date)) errors.date = MISSING_DATE;
  if (!values.allDay && !inputsToDate("2000-01-01", values.time)) errors.time = MISSING_TIME;
  return errors;
}

/**
 * Checks the form values (required fields first, then the shared event schema) and derives the
 * start and end. `original` is the event being edited, if any.
 */
export function validateForm(values: FormValues, original?: OriginalRange): Validation {
  const errors = requiredErrors(values);
  const range = values.allDay ? allDayRange(values.date, original) : timedRange(values.date, values.time, original);
  if (Object.keys(errors).length > 0 || !range) return { ok: false, errors };

  const parsed = eventInputSchema.safeParse({
    title: values.title.trim(),
    category: values.category,
    start: range.start.toISOString(),
    end: range.end.toISOString(),
    allDay: values.allDay,
  });
  if (parsed.success) {
    const { title, category, start, end, allDay } = parsed.data;
    return { ok: true, fields: { title, category, start, end, allDay } };
  }

  for (const issue of parsed.error.issues) {
    const field = issue.path[0];
    if (field === "title") errors.title = `Title must be at most ${TITLE_MAX_LENGTH} characters`;
    else if (field === "category") errors.category = "Choose a category";
    else errors.date = MISSING_DATE;
  }
  return { ok: false, errors };
}
