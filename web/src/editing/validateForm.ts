import { eventInputSchema, isTimeZone, TITLE_MAX_LENGTH, type CalendarEvent } from "@calendar/shared";
import type { EventFields } from "../api/client";
import { addDays, shownEnd } from "../lib/calendarDates";
import { daySpan } from "../lib/groupByDay";
import { dateToInput, inputsToDate, isoToDateInput, isoToTimeInput } from "./localDateTime";

export interface FormValues {
  title: string;
  /** Date input value, local. */
  date: string;
  /** Date input value, local; used only while `allDay` is on. Empty means no end date. */
  endDate: string;
  /** Time input value, local; not used while `allDay` is on. */
  time: string;
  /** Time input value, local; used only while `allDay` is off. Empty means no end time. */
  endTime: string;
  allDay: boolean;
  /** Name ids; empty means Everyone. */
  people: number[];
}

/** The date and time fields of the form. */
export type WhenValues = Pick<FormValues, "date" | "endDate" | "time" | "endTime" | "allDay">;

/** The saved event being edited. */
export type OriginalRange = Pick<CalendarEvent, "start" | "end" | "allDay" | "timeZone">;

export type FormField = "title" | "date" | "endDate" | "time" | "endTime";
export type FormErrors = Partial<Record<FormField, string>>;

export type Validation = { ok: true; fields: EventFields } | { ok: false; errors: FormErrors };

/** The start time of a new event, and of an all-day event that is made timed. */
export const DEFAULT_TIME = "12:00";

/** Sent when the browser names no usable time zone. */
const FALLBACK_TIME_ZONE = "UTC";

const MISSING_TITLE = "Give the event a title.";
const MISSING_DATE = "Pick a date.";
const MISSING_TIME = "Pick a start time.";
const END_DATE_BEFORE_START = "The end date is before the start date.";
const END_TIME_NOT_AFTER_START = "The end time must be after the start time.";

/**
 * What the fields say when a saved event is opened. The end date is filled only when the end falls
 * on a later day, and the end time only when it is later than the start on the same day.
 */
export function whenValuesOf({ start, end, allDay }: OriginalRange): WhenValues {
  const span = end === null ? 0 : daySpan(start, end);
  return {
    date: isoToDateInput(start),
    endDate: span > 0 ? dateToInput(addDays(new Date(start), span)) : "",
    time: allDay ? DEFAULT_TIME : isoToTimeInput(start),
    endTime: shownEnd({ start, end, allDay }) ?? "",
    allDay,
  };
}

/** All day starts at 00:00 of the date and ends at 23:59 of the end date, if there is one. */
function allDayRange({ date, endDate }: FormValues) {
  const start = inputsToDate(date);
  if (!start) return undefined;
  if (!endDate) return { start, end: null };
  const end = inputsToDate(endDate, "23:59");
  return end && { start, end };
}

/**
 * The instant of a typed end time. A time field cannot say which pass of an hour that clocks repeat
 * it means, so when the start is in the second pass a later time is counted from the start.
 */
function typedEnd(start: Date, { date, time, endTime }: FormValues): Date | undefined {
  const end = inputsToDate(date, endTime);
  const typedStart = inputsToDate(date, time);
  if (!end || !typedStart || end > start || end <= typedStart) return end;
  return new Date(start.getTime() + end.getTime() - typedStart.getTime());
}

/** A field that still says what it did when the event was opened keeps the stored instant. */
function timedRange(values: FormValues, original: OriginalRange | undefined) {
  const timed = original && !original.allDay ? original : undefined;
  const opened = timed && whenValuesOf(timed);
  const isSameDate = opened?.date === values.date;
  const start = timed && isSameDate && values.time === opened?.time ? new Date(timed.start) : inputsToDate(values.date, values.time);
  if (!start) return undefined;
  if (!values.endTime) return { start, end: null };
  const end = timed?.end && isSameDate && values.endTime === opened?.endTime ? new Date(timed.end) : typedEnd(start, values);
  return end && { start, end };
}

function browserTimeZone(): string {
  const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  return zone && isTimeZone(zone) ? zone : FALLBACK_TIME_ZONE;
}

/** Whether the date and time fields still say what they did when the event was opened. */
function isSameWhen(values: FormValues, original: OriginalRange): boolean {
  const opened = whenValuesOf(original);
  const shown = values.allDay ? (["date", "endDate"] as const) : (["date", "time", "endTime"] as const);
  return values.allDay === opened.allDay && shown.every((field) => values[field] === opened[field]);
}

/**
 * The start, end and time zone to send. An edit that moves nothing sends the stored ones, so that
 * a rename from another time zone does not shift the event.
 */
function whenToSend(values: FormValues, original: OriginalRange | undefined, range: { start: Date; end: Date | null }) {
  if (original?.timeZone && isSameWhen(values, original)) {
    return { start: original.start, end: original.end, timeZone: original.timeZone };
  }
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
  if (values.allDay && values.endDate && !inputsToDate(values.endDate)) errors.endDate = MISSING_DATE;
  if (!values.allDay && !inputsToDate("2000-01-01", values.time)) errors.time = MISSING_TIME;
  return errors;
}

/** An all-day end may be on the start day; a timed end must be later than the start. */
function orderErrors(allDay: boolean, range: { start: Date; end: Date | null } | undefined): FormErrors {
  if (!range?.end) return {};
  if (allDay) return range.end < range.start ? { endDate: END_DATE_BEFORE_START } : {};
  return range.end <= range.start ? { endTime: END_TIME_NOT_AFTER_START } : {};
}

/**
 * Checks the form values (the fields first, then the shared event schema) and derives the start,
 * end and time zone. `original` is the event being edited, if any.
 */
export function validateForm(values: FormValues, original?: OriginalRange): Validation {
  const range = values.allDay ? allDayRange(values) : timedRange(values, original);
  const errors = { ...requiredErrors(values), ...orderErrors(values.allDay, range) };
  if (Object.keys(errors).length > 0 || !range) return { ok: false, errors };

  const parsed = eventInputSchema.safeParse({
    title: values.title.trim(),
    ...whenToSend(values, original, range),
    allDay: values.allDay,
    people: values.people,
    // The form has no repeat fields: it saves a one-off, or one date of a series.
    repeat: null,
  });
  if (parsed.success) {
    const { title, start, end, allDay, timeZone, people, repeat } = parsed.data;
    return { ok: true, fields: { title, start, end, allDay, timeZone, people, repeat } };
  }

  for (const issue of parsed.error.issues) {
    const field = issue.path[0];
    if (field === "title") errors.title = `Title must be at most ${TITLE_MAX_LENGTH} characters`;
    // The schema also asks for a timed end on the start's day, which can differ under the fallback zone.
    else if (field === "end") Object.assign(errors, values.allDay ? { endDate: END_DATE_BEFORE_START } : { endTime: END_TIME_NOT_AFTER_START });
    else errors.date = MISSING_DATE;
  }
  return { ok: false, errors };
}
