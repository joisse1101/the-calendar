/**
 * Repeat rules and the dates they give. Local dates are "yyyy-mm-dd" strings in the event's zone,
 * instants are ISO strings. Pure, so the server and the browser's mock server share it.
 */
import { z } from "zod";

/** The highest "every" and "after N times". */
export const REPEAT_MAX = 999;

const DAYS_PER_WEEK = 7;
const MONTHS_PER_YEAR = 12;
/** The nth weekday that means the last one of its month. */
export const LAST_NTH = 5;
const DAY_MS = 86_400_000;
/** 1 January 1970, day number 0, was a Thursday; weekdays count from Monday. */
const EPOCH_WEEKDAY = 3;
/** Far above any real count of periods; it only stops a loop that nothing else would. */
const MAX_PERIODS = 100_000;

export const repeatRuleSchema = z
  .object({
    freq: z.enum(["day", "week", "month", "year"]),
    every: z.number().int().min(1).max(REPEAT_MAX),
    /** 0 (Monday) to 6; used by a weekly rule only. */
    days: z.array(z.number().int().min(0).max(6)).max(DAYS_PER_WEEK),
    /** Used by a monthly rule only. */
    monthBy: z.enum(["date", "weekday"]),
    /** 1 to 5, 5 meaning last; used by a monthly weekday rule only. */
    nth: z.number().int().min(1).max(LAST_NTH).optional(),
    ends: z.enum(["never", "date", "count"]),
    /** The last day the series may have, itself included. */
    until: z.iso.date().optional(),
    count: z.number().int().min(1).max(REPEAT_MAX).optional(),
  })
  .refine((rule) => rule.freq !== "week" || rule.days.length > 0, {
    message: "a weekly rule needs at least one day",
    path: ["days"],
  })
  .refine((rule) => rule.ends !== "date" || rule.until !== undefined, {
    message: "a rule that ends on a date needs until",
    path: ["until"],
  })
  .refine((rule) => rule.ends !== "count" || rule.count !== undefined, {
    message: "a rule that ends after a number of times needs count",
    path: ["count"],
  });

export type RepeatRule = z.output<typeof repeatRuleSchema>;

export interface LocalDateTime {
  date: string;
  /** Milliseconds after local midnight. */
  time: number;
}

/** When an event is, as it is stored: for a series these are the anchor's. */
export interface EventTimes {
  start: string;
  end: string | null;
  allDay: boolean;
  timeZone: string;
}

/**
 * A series' local start and end times, in milliseconds after local midnight. They are stored
 * beside the anchor's instants, which cannot express a time the anchor date skips.
 */
export interface LocalTimes {
  localStart: number;
  /** Null for a series without an end. */
  localEnd: number | null;
}

/** A series' anchor: its instants give the anchor date and span, the local times the times. */
export interface SeriesTimes extends EventTimes, LocalTimes {}

export interface RepeatingTimes extends SeriesTimes {
  repeat: RepeatRule;
  /** Dates taken out of the series. */
  removed: readonly string[];
}

export interface Occurrence {
  date: string;
  start: string;
  end: string | null;
}

/* Calendar days as numbers, which compare and add without a time zone. */

function toDayNumber(year: number, monthIndex: number, day: number): number {
  const date = new Date(0);
  // Not Date.UTC, which reads the years 0 to 99 as 1900 to 1999.
  date.setUTCFullYear(year, monthIndex, day);
  return date.getTime() / DAY_MS;
}

function parseDate(date: string): number {
  return toDayNumber(Number(date.slice(0, 4)), Number(date.slice(5, 7)) - 1, Number(date.slice(8, 10)));
}

function formatDate(dayNumber: number): string {
  return new Date(dayNumber * DAY_MS).toISOString().slice(0, 10);
}

const LAST_DAY = toDayNumber(9999, 11, 31);

function weekdayOfDay(dayNumber: number): number {
  return (((dayNumber + EPOCH_WEEKDAY) % DAYS_PER_WEEK) + DAYS_PER_WEEK) % DAYS_PER_WEEK;
}

function dayOfMonth(dayNumber: number): number {
  return new Date(dayNumber * DAY_MS).getUTCDate();
}

/** Months since January of year 0. */
function monthIndexOfDay(dayNumber: number): number {
  const date = new Date(dayNumber * DAY_MS);
  return date.getUTCFullYear() * MONTHS_PER_YEAR + date.getUTCMonth();
}

function firstOfMonth(monthIndex: number): number {
  return toDayNumber(Math.floor(monthIndex / MONTHS_PER_YEAR), monthIndex % MONTHS_PER_YEAR, 1);
}

export function addDays(date: string, days: number): string {
  return formatDate(parseDate(date) + days);
}

export function daysBetween(from: string, to: string): number {
  return parseDate(to) - parseDate(from);
}

/** 0 (Monday) to 6. */
export function weekdayOf(date: string): number {
  return weekdayOfDay(parseDate(date));
}

/** Months since January of year 0, so that dates can be shifted by whole months and years. */
export function monthIndexOf(date: string): number {
  return monthIndexOfDay(parseDate(date));
}

/* Time zones. */

const formats = new Map<string, Intl.DateTimeFormat>();

function formatFor(timeZone: string): Intl.DateTimeFormat {
  let format = formats.get(timeZone);
  if (!format) {
    format = new Intl.DateTimeFormat("en-US", {
      timeZone,
      hourCycle: "h23",
      year: "numeric",
      month: "numeric",
      day: "numeric",
      hour: "numeric",
      minute: "numeric",
      second: "numeric",
    });
    formats.set(timeZone, format);
  }
  return format;
}

/** The local date and time of an instant, as the milliseconds that would name it in UTC. */
function wallTime(instant: number, timeZone: string): number {
  const parts = new Map(formatFor(timeZone).formatToParts(instant).map((part) => [part.type, Number(part.value)]));
  const part = (type: Intl.DateTimeFormatPartTypes): number => parts.get(type) ?? 0;
  const day = toDayNumber(part("year"), part("month") - 1, part("day"));
  const seconds = (part("hour") * 60 + part("minute")) * 60 + part("second");
  const millis = ((instant % 1000) + 1000) % 1000;
  return day * DAY_MS + seconds * 1000 + millis;
}

export function toLocal(instant: string, timeZone: string): LocalDateTime {
  const wall = wallTime(Date.parse(instant), timeZone);
  const day = Math.floor(wall / DAY_MS);
  return { date: formatDate(day), time: wall - day * DAY_MS };
}

/**
 * The instant of a local date and time. A time a clock change repeats gives the earlier instant,
 * and one it skips lands the length of the gap later.
 */
export function toInstant(date: string, time: number, timeZone: string): string {
  const wall = parseDate(date) * DAY_MS + time;
  const offsetAt = (instant: number): number => wallTime(instant, timeZone) - instant;
  const earlierOffset = wall - offsetAt(wall - DAY_MS);
  const laterOffset = wall - offsetAt(wall + DAY_MS);
  const matches = [earlierOffset, laterOffset].filter((instant) => wallTime(instant, timeZone) === wall);
  const instant = matches.length > 0 ? Math.min(...matches) : earlierOffset;
  return new Date(instant).toISOString();
}

/* Rules. */

/** Which weekday of its month a date is: 1 to 5, 5 standing for last. */
function nthOfDay(dayNumber: number): number {
  return Math.ceil(dayOfMonth(dayNumber) / DAYS_PER_WEEK);
}

/**
 * The day a month has for a monthly or yearly rule whose start date is `templateDay`: the same
 * day of the month or, by weekday, its nth such weekday. Null when the month has no such day.
 */
function dayInMonth(monthIndex: number, rule: RepeatRule, templateDay: number): number | null {
  const first = firstOfMonth(monthIndex);
  const length = firstOfMonth(monthIndex + 1) - first;
  if (rule.freq !== "month" || rule.monthBy !== "weekday") {
    const day = dayOfMonth(templateDay);
    return day <= length ? first + day - 1 : null;
  }
  const weekday = weekdayOfDay(templateDay);
  const nth = rule.nth ?? nthOfDay(templateDay);
  if (nth === LAST_NTH) {
    const last = first + length - 1;
    return last - ((weekdayOfDay(last) - weekday + DAYS_PER_WEEK) % DAYS_PER_WEEK);
  }
  const firstMatch = first + ((weekday - weekdayOfDay(first) + DAYS_PER_WEEK) % DAYS_PER_WEEK);
  return firstMatch + (nth - 1) * DAYS_PER_WEEK;
}

/** `dayInMonth` for dates: the day the month `monthIndex` has for a rule shaped on `templateDate`. */
export function dateInMonth(monthIndex: number, rule: RepeatRule, templateDate: string): string | null {
  const day = dayInMonth(monthIndex, rule, parseDate(templateDate));
  return day === null ? null : formatDate(day);
}

/**
 * The rule with only the parts its frequency and `ends` use. `startDate` is the local date the
 * rule was chosen on: it sets `nth` when that is missing or does not give the date.
 */
export function normaliseRepeat(rule: RepeatRule, startDate: string): RepeatRule {
  const { freq, every, ends } = rule;
  const days = freq === "week" ? [...new Set(rule.days)].sort((a, b) => a - b) : [];
  const monthBy = freq === "month" ? rule.monthBy : "date";
  const normalised: RepeatRule = { freq, every, days, monthBy, ends };
  if (ends === "date") normalised.until = rule.until;
  if (ends === "count") normalised.count = rule.count;
  if (monthBy !== "weekday") return normalised;

  const start = parseDate(startDate);
  const isNthOfStart = rule.nth !== undefined && dayInMonth(monthIndexOfDay(start), rule, start) === start;
  return { ...normalised, nth: isNthOfStart ? rule.nth : nthOfDay(start) };
}

/* Dates of a series. */

interface Period {
  /** No date of the period is before this day. */
  from: number;
  days: number[];
}

interface Periods {
  at: (index: number) => Period;
  /** The index of the last period that starts on or before a day that is not before the start. */
  indexOf: (day: number) => number;
}

function periodsOf(rule: RepeatRule, start: number): Periods {
  if (rule.freq === "day") {
    return {
      at: (index) => {
        const day = start + index * rule.every;
        return { from: day, days: [day] };
      },
      indexOf: (day) => Math.floor((day - start) / rule.every),
    };
  }
  if (rule.freq === "week") {
    const monday = start - weekdayOfDay(start);
    const step = rule.every * DAYS_PER_WEEK;
    const weekdays = [...new Set(rule.days)].sort((a, b) => a - b);
    return {
      at: (index) => {
        const from = monday + index * step;
        return { from, days: weekdays.map((weekday) => from + weekday) };
      },
      indexOf: (day) => Math.floor((day - monday) / step),
    };
  }
  const startMonth = monthIndexOfDay(start);
  const step = rule.freq === "month" ? rule.every : rule.every * MONTHS_PER_YEAR;
  return {
    at: (index) => {
      const month = startMonth + index * step;
      const day = dayInMonth(month, rule, start);
      return { from: firstOfMonth(month), days: day === null ? [] : [day] };
    },
    indexOf: (day) => Math.floor((monthIndexOfDay(day) - startMonth) / step),
  };
}

/**
 * The dates of a series anchored on `startDate`, ascending, from `fromDate` on; removed dates are
 * among them. A series that never ends runs to the year 9999, so the caller stops reading.
 */
export function* seriesDates(rule: RepeatRule, startDate: string, fromDate: string = startDate): Generator<string> {
  yield* datesFrom(rule, parseDate(startDate), parseDate(fromDate));
}

function* datesFrom(rule: RepeatRule, start: number, fromDay: number): Generator<string> {
  const from = Math.max(start, fromDay);
  const last = rule.ends === "date" && rule.until !== undefined ? parseDate(rule.until) : LAST_DAY;
  const periods = periodsOf(rule, start);
  const isCounted = rule.ends === "count";
  let left = isCounted ? (rule.count ?? 0) : Number.POSITIVE_INFINITY;
  // "After N times" counts from the start, so only other rules can jump ahead.
  let index = isCounted ? 0 : periods.indexOf(from);

  for (let step = 0; step < MAX_PERIODS && left > 0; step++, index++) {
    const period = periods.at(index);
    if (period.from > last) return;
    for (const day of period.days) {
      if (day < start) continue;
      if (day > last || left === 0) return;
      left -= 1;
      if (day >= from) yield formatDate(day);
    }
  }
}

/** The dates of a series from `from` to `to`, both included; removed dates are among them. */
export function datesBetween(rule: RepeatRule, startDate: string, from: string, to: string): string[] {
  return takeThrough(datesFrom(rule, parseDate(startDate), parseDate(from)), parseDate(to));
}

function takeThrough(dates: Generator<string>, to: number): string[] {
  const taken: string[] = [];
  for (const date of dates) {
    if (parseDate(date) > to) break;
    taken.push(date);
  }
  return taken;
}

/** The first date a rule gives from `startDate` on, or undefined when it gives none. */
export function firstDate(rule: RepeatRule, startDate: string): string | undefined {
  return seriesDates(rule, startDate).next().value ?? undefined;
}

export function ruleGivesDate(rule: RepeatRule, startDate: string): boolean {
  return firstDate(rule, startDate) !== undefined;
}

/** Whether the rule generates `date`, removed or not. False for a text that is no date. */
export function isSeriesDate(rule: RepeatRule, startDate: string, date: string): boolean {
  if (!z.iso.date().safeParse(date).success) return false;
  return datesBetween(rule, startDate, date, date).length > 0;
}

/* Occurrences. */

/** The local times of an event's own instants, to store when it starts to repeat. */
export function localTimesOf({ start, end, timeZone }: EventTimes): LocalTimes {
  return {
    localStart: toLocal(start, timeZone).time,
    localEnd: end === null ? null : toLocal(end, timeZone).time,
  };
}

/** The start and end that a series' local times give on `date`. */
export function occurrenceTimes(anchor: SeriesTimes, date: string): { start: string; end: string | null } {
  const { timeZone, localStart, localEnd } = anchor;
  const start = toInstant(date, localStart, timeZone);
  if (anchor.end === null || localEnd === null) return { start, end: null };

  if (anchor.allDay) {
    return { start, end: toInstant(addDays(date, spanInDays(anchor)), localEnd, timeZone) };
  }
  const end = toInstant(date, localEnd, timeZone);
  if (Date.parse(end) > Date.parse(start)) return { start, end };

  // A clock change left no time between them, so the event keeps its length instead. The local
  // times give none when the end is in a repeated hour; the anchor's instants do then.
  const localLength = localEnd - localStart;
  const length = localLength > 0 ? localLength : Date.parse(anchor.end) - Date.parse(anchor.start);
  return { start, end: new Date(Date.parse(start) + length).toISOString() };
}

/** How many days after its start date an all-day event ends; 0 for a timed one. */
function spanInDays({ start, end, allDay, timeZone }: EventTimes): number {
  if (!allDay || end === null) return 0;
  return daysBetween(toLocal(start, timeZone).date, toLocal(end, timeZone).date);
}

/**
 * The occurrences of one series that overlap the instants `from` to `to`, earliest first, without
 * the removed dates. One without an end overlaps only a range that holds its start.
 */
export function occurrencesInRange(series: RepeatingTimes, from: string, to: string): Occurrence[] {
  const { repeat, timeZone } = series;
  const anchorDay = parseDate(toLocal(series.start, timeZone).date);
  // A day to spare on each side, for occurrences a clock change moved across midnight.
  const fromDay = parseDate(toLocal(from, timeZone).date) - spanInDays(series) - 1;
  const toDay = parseDate(toLocal(to, timeZone).date) + 1;
  const removed = new Set(series.removed);
  const fromTime = Date.parse(from);
  const toTime = Date.parse(to);

  return takeThrough(datesFrom(repeat, anchorDay, fromDay), toDay)
    .filter((date) => !removed.has(date))
    .map((date) => ({ date, ...occurrenceTimes(series, date) }))
    .filter(({ start, end }) => Date.parse(start) <= toTime && Date.parse(end ?? start) >= fromTime);
}
