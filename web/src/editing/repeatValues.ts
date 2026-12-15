import {
  addDays,
  daysBetween,
  REPEAT_MAX,
  toLocal,
  weekdayOf,
  type CalendarEvent,
  type RepeatRule,
  type SeriesScope,
} from "@calendar/shared";
import { isoToDateInput } from "./localDateTime";

/** What the "Repeats" select offers; a preset is a rule on its first day, "custom" opens the box. */
export type RepeatChoice = "none" | RepeatRule["freq"] | "custom";

/** The custom box's fields. The numbers stay text, so that they can be empty while typed. */
export interface CustomRepeat {
  every: string;
  unit: RepeatRule["freq"];
  /** 0 (Monday) to 6, in the browser's days; see `shiftOf`. */
  days: number[];
  monthBy: RepeatRule["monthBy"];
  ends: RepeatRule["ends"];
  /** Date input value; empty until a date is picked. */
  until: string;
  count: string;
}

export interface RepeatValues {
  repeat: RepeatChoice;
  custom: CustomRepeat;
}

/** What a form keeps of the repeat fields and the scope. */
export interface RepeatFormValues extends RepeatValues {
  /** What a change to a repeating event applies to; only a series occurrence uses it. */
  scope: SeriesScope;
}

/** The part of an opened event that the repeat fields read. */
export type OpenedSeries = Pick<CalendarEvent, "start" | "timeZone" | "repeat" | "occurrenceDate">;

export type RepeatField = "repeatEvery" | "repeatDays" | "repeatEnd" | "repeatCount";
export type RepeatErrors = Partial<Record<RepeatField, string>>;

export const EVERY_MESSAGE = "Say how often it repeats, 1 or more.";
export const EVERY_MAX_MESSAGE = `Say how often it repeats, ${REPEAT_MAX} at most.`;
export const DAYS_MESSAGE = "Pick at least one day to repeat on.";
export const END_MESSAGE = "Pick a repeat end date on or after the first day.";
export const COUNT_MESSAGE = "Say how many times it happens, 1 or more.";
export const COUNT_MAX_MESSAGE = `Say how many times it happens, ${REPEAT_MAX} at most.`;

export const DAY_NAMES = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
export const MONTH_NAMES = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];
const NTH_NAMES = ["first", "second", "third", "fourth", "last"];

const DAYS_PER_WEEK = 7;
const DAYS_PER_NTH = 7;
const DEFAULT_COUNT = "10";
const DATE_INPUT = /^\d{4}-\d{2}-\d{2}$/;

/** Whether the text is a full date input value, so that the shared date functions can read it. */
export function isDateInput(value: string): boolean {
  return DATE_INPUT.test(value);
}

/** The day of the week, 0 for Monday, of a date input value; Monday while there is no date. */
function weekdayOfInput(date: string): number {
  return isDateInput(date) ? weekdayOf(date) : 0;
}

/** The day of the month of a date input value, or 1 while there is no date. */
export function dayOfMonthOf(date: string): number {
  return isDateInput(date) ? Number(date.slice(8, 10)) : 1;
}

export function monthNameOf(date: string): string {
  return isDateInput(date) ? MONTH_NAMES[Number(date.slice(5, 7)) - 1] : MONTH_NAMES[0];
}

export function weekdayNameOf(date: string): string {
  return DAY_NAMES[weekdayOfInput(date)];
}

/** Which of its weekday in the month a date is, 1 to 5, as the server stores it when none is sent. */
export function nthOfDate(date: string): number {
  return Math.min(Math.ceil(dayOfMonthOf(date) / DAYS_PER_NTH), NTH_NAMES.length);
}

export function nthName(nth: number): string {
  return NTH_NAMES[nth - 1];
}

function rotate(days: readonly number[], by: number): number[] {
  return days.map((day) => (((day + by) % DAYS_PER_WEEK) + DAYS_PER_WEEK) % DAYS_PER_WEEK).sort((a, b) => a - b);
}

/**
 * The browser's date of an instant minus its date in `timeZone`, in days. A rule's weekdays and end
 * date are in the zone that is sent, the fields in the browser's, so they move by this much.
 */
export function shiftOf(instant: string, timeZone: string): number {
  return daysBetween(toLocal(instant, timeZone).date, isoToDateInput(instant));
}

export function customFrom(rule: RepeatRule | null, date: string): CustomRepeat {
  return {
    every: String(rule?.every ?? 1),
    unit: rule?.freq ?? "week",
    days: rule?.freq === "week" ? [...rule.days] : [weekdayOfInput(date)],
    monthBy: rule?.monthBy ?? "date",
    ends: rule?.ends ?? "never",
    until: rule?.until ?? "",
    count: String(rule?.count ?? DEFAULT_COUNT),
  };
}

/** The select's choice for a rule: a preset only when it is nothing more than that preset. */
export function repeatOf(rule: RepeatRule | null, date: string): RepeatChoice {
  if (!rule) return "none";
  let isPlain = rule.every === 1 && rule.ends === "never";
  if (rule.freq === "week") isPlain = isPlain && rule.days.length === 1 && rule.days[0] === weekdayOfInput(date);
  if (rule.freq === "month") isPlain = isPlain && rule.monthBy !== "weekday";
  return isPlain ? rule.freq : "custom";
}

/** The rule of an event as the form shows it: its weekdays and end date moved to the browser's. */
function shownRule(event: OpenedSeries): RepeatRule | null {
  const { repeat, start, timeZone } = event;
  if (repeat === null) return null;
  const shift = timeZone ? shiftOf(start, timeZone) : 0;
  const shown: RepeatRule = { ...repeat, days: rotate(repeat.days, shift) };
  if (repeat.until !== undefined) shown.until = addDays(repeat.until, shift);
  return shown;
}

/** The repeat fields as they open for an event, whose date in the form is `date`. */
export function repeatValuesOf(event: OpenedSeries, date: string): RepeatValues {
  const rule = shownRule(event);
  return { repeat: repeatOf(rule, date), custom: customFrom(rule, date) };
}

/** The values that start a form for an event, scope included. */
export function repeatFormValuesOf(event: OpenedSeries, date: string): RepeatFormValues {
  return { ...repeatValuesOf(event, date), scope: "one" };
}

/** The rule the fields say, in the browser's days, or null for "Does not repeat". */
export function ruleFrom({ date, repeat, custom }: { date: string } & RepeatValues): RepeatRule | null {
  if (repeat === "none") return null;
  if (repeat !== "custom") {
    return { freq: repeat, every: 1, days: [weekdayOfInput(date)], monthBy: "date", ends: "never" };
  }
  const rule: RepeatRule = {
    freq: custom.unit,
    every: Number(custom.every),
    days: custom.unit === "week" ? [...custom.days] : [],
    monthBy: custom.monthBy,
    ends: custom.ends,
  };
  if (custom.ends === "date") rule.until = custom.until;
  if (custom.ends === "count") rule.count = Number(custom.count);
  return rule;
}

/** A series occurrence that was opened: the event being edited has a rule and its own date. */
export type OpenedOccurrence = OpenedSeries & { repeat: RepeatRule; occurrenceDate: string };

export function isOccurrence(event: Partial<OpenedSeries> | undefined): event is OpenedOccurrence {
  return Boolean(event?.repeat) && Boolean(event?.occurrenceDate);
}

/** Whether the person has chosen to change how the series repeats, and so sees the repeat fields. */
export function showsRepeatFields(scope: SeriesScope, opened: Partial<OpenedSeries> | undefined): boolean {
  return !isOccurrence(opened) || scope !== "one";
}

/**
 * The monthly weekday's number to show and send: the stored rule's while the date is still the
 * one the event opened on, else the date's own.
 */
export function nthFor(date: string, openedDate: string | undefined, stored: RepeatRule | null | undefined): number {
  if (date === openedDate && stored?.freq === "month" && stored.monthBy === "weekday" && stored.nth !== undefined) {
    return stored.nth;
  }
  return nthOfDate(date);
}

/** The rule in the browser's days with the `nth` the form shows, for the summary line. */
export function summaryRule(
  values: { date: string } & RepeatValues,
  opened: { date: string; repeat: RepeatRule | null } | undefined,
): RepeatRule | null {
  const rule = ruleFrom(values);
  if (rule?.freq === "month" && rule.monthBy === "weekday") {
    return { ...rule, nth: nthFor(values.date, opened?.date, opened?.repeat) };
  }
  return rule;
}

/** A date that is before every date a series can have. */
const NO_LIMIT = "0000-01-01";

/**
 * The earliest repeat end date to accept, or undefined for the form's date. A change to a whole
 * series may end it before the occurrence that was opened: the page does not know the series' first
 * date, so it leaves that to the server, which refuses an end that gives no date.
 */
export function endLimitOf(scope: SeriesScope, opened: Partial<OpenedSeries> | undefined): string | undefined {
  return isOccurrence(opened) && scope === "all" ? NO_LIMIT : undefined;
}

/**
 * What is wrong with a custom rule's fields; nothing while another choice is made. A repeat end
 * date must be on or after `limit`, which is the form's date unless it is given.
 */
export function repeatErrorsOf({ date, repeat, custom }: { date: string } & RepeatValues, limit: string = date): RepeatErrors {
  if (repeat !== "custom") return {};
  const errors: RepeatErrors = {};
  const every = Number(custom.every);
  if (!Number.isInteger(every) || every < 1) errors.repeatEvery = EVERY_MESSAGE;
  else if (every > REPEAT_MAX) errors.repeatEvery = EVERY_MAX_MESSAGE;
  if (custom.unit === "week" && custom.days.length === 0) errors.repeatDays = DAYS_MESSAGE;
  if (custom.ends === "date" && !(isDateInput(custom.until) && custom.until >= limit)) errors.repeatEnd = END_MESSAGE;
  const count = Number(custom.count);
  if (custom.ends === "count" && (!Number.isInteger(count) || count < 1)) errors.repeatCount = COUNT_MESSAGE;
  else if (custom.ends === "count" && count > REPEAT_MAX) errors.repeatCount = COUNT_MAX_MESSAGE;
  return errors;
}

function isSameDays(a: readonly number[], b: readonly number[]): boolean {
  const sorted = (days: readonly number[]) => [...days].sort((x, y) => x - y).join(",");
  return sorted(a) === sorted(b);
}

/** Whether the repeat fields still say what they did when the event opened. */
export function isSameRepeat(values: RepeatValues, opened: RepeatValues): boolean {
  const { custom } = values;
  return (
    values.repeat === opened.repeat &&
    isSameDays(custom.days, opened.custom.days) &&
    (["every", "unit", "monthBy", "ends", "until", "count"] as const).every((key) => custom[key] === opened.custom[key])
  );
}

/**
 * The rule to send, in the days of the zone that is sent. `sentStart` is the start that goes with
 * it. Fields that still say what they did on opening send the stored rule as it is; otherwise the
 * weekdays and end date move by minus the shift of the sent start, and `nth` goes back only while
 * the date is the one the event opened on.
 */
export function ruleToSend(
  values: { date: string; scope: SeriesScope } & RepeatValues,
  opened: (OpenedSeries & { date: string }) | undefined,
  sentStart: { instant: string; timeZone: string },
): RepeatRule | null {
  const isSeries = isOccurrence(opened);
  if (isSeries && values.scope === "one") return null;
  if (isSeries && values.date === opened.date && isSameRepeat(values, repeatValuesOf(opened, opened.date))) {
    return opened.repeat;
  }
  const rule = ruleFrom(values);
  if (!rule) return null;

  const shift = shiftOf(sentStart.instant, sentStart.timeZone);
  const sent: RepeatRule = { ...rule, days: rule.freq === "week" ? rotate(rule.days, -shift) : [] };
  if (rule.until !== undefined) sent.until = addDays(rule.until, -shift);
  if (rule.freq === "month" && rule.monthBy === "weekday" && values.date === opened?.date) {
    const stored = opened?.repeat?.nth;
    if (stored !== undefined) sent.nth = stored;
  }
  return sent;
}
