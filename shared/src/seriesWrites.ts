/**
 * What a change or a delete of part of a series does to what is stored. Pure, so the server and
 * the browser's mock server share it; the callers only write what a plan returns.
 */
import { z } from "zod";
import {
  addDays,
  dateInMonth,
  datesBetween,
  daysBetween,
  firstDate,
  LAST_NTH,
  monthIndexOf,
  normaliseRepeat,
  occurrenceTimes,
  ruleGivesDate,
  isSeriesDate,
  localTimesOf,
  seriesDates,
  toLocal,
  type EventTimes,
  type LocalTimes,
  type RepeatRule,
} from "./repeat.js";

export const seriesScopeSchema = z.enum(["one", "following", "all"]);
export type SeriesScope = z.output<typeof seriesScopeSchema>;

/** A stored event: one that does not repeat has a null rule and no removed dates. */
export interface EventRecord extends EventTimes {
  title: string;
  people: number[];
  repeat: RepeatRule | null;
  removed: string[];
  /** A series' local times (see LocalTimes); null on a one-off. */
  localStart: number | null;
  localEnd: number | null;
}

export interface SeriesRecord extends EventRecord, LocalTimes {
  repeat: RepeatRule;
  localStart: number;
}

export interface SeriesTarget {
  scope?: SeriesScope | undefined;
  occurrenceDate?: string | undefined;
}

/** The fields of an event that a write body names. */
export type EventBody = Omit<EventRecord, "removed" | "localStart" | "localEnd">;

/** The body of a change to a series. */
export interface SeriesUpdate extends SeriesTarget, EventBody {}

export type PlanField = "scope" | "occurrenceDate" | "timeZone" | "repeat";

export interface PlanFailure {
  ok: false;
  field: PlanField;
  reason: string;
}

export interface UpdatedSeries {
  ok: true;
  /** What the stored series becomes, or null to delete it. */
  series: EventRecord | null;
  /** Whether the person changed the series itself, and so is its last editor. */
  isSeriesEdited: boolean;
  /** A new event to store, edited by this person, or null. */
  added: EventRecord | null;
}

export interface ThinnedSeries {
  ok: true;
  /** What the stored series becomes, or null to delete it. */
  series: SeriesRecord | null;
}

interface FoundTarget {
  ok: true;
  scope: SeriesScope;
  date: string;
}

const MONTHS_PER_YEAR = 12;
const DAYS_PER_WEEK = 7;
const LAST_YEAR = 9999;

function fail(field: PlanField, reason: string): PlanFailure {
  return { ok: false, field, reason };
}

function anchorDateOf({ start, timeZone }: EventTimes): string {
  return toLocal(start, timeZone).date;
}

function findTarget(series: SeriesRecord, { scope, occurrenceDate }: SeriesTarget): FoundTarget | PlanFailure {
  if (scope === undefined) return fail("scope", "is required for a repeating event");
  if (occurrenceDate === undefined) return fail("occurrenceDate", "is required for a repeating event");
  const isDate = isSeriesDate(series.repeat, anchorDateOf(series), occurrenceDate);
  if (!isDate || series.removed.includes(occurrenceDate)) {
    return fail("occurrenceDate", "the series has no event on that date");
  }
  return { ok: true, scope, date: occurrenceDate };
}

/** The record, or null when it is a series with no date left. */
function keepIfDated<T extends EventRecord>(record: T): T | null {
  if (record.repeat === null) return record;
  for (const date of seriesDates(record.repeat, anchorDateOf(record))) {
    if (!record.removed.includes(date)) return record;
  }
  return null;
}

function hasEarlierDate(series: SeriesRecord, date: string): boolean {
  return (firstDate(series.repeat, anchorDateOf(series)) ?? date) < date;
}

function withoutDate(series: SeriesRecord, date: string): SeriesRecord {
  return { ...series, removed: [...series.removed, date].sort() };
}

/** The series ended the day before `date`. */
function endedBefore(series: SeriesRecord, date: string): SeriesRecord {
  const { freq, every, days, monthBy, nth } = series.repeat;
  const repeat: RepeatRule = { freq, every, days, monthBy, ends: "date", until: addDays(date, -1) };
  if (nth !== undefined) repeat.nth = nth;
  return { ...series, repeat, removed: series.removed.filter((removed) => removed < date) };
}

/** The event a change stores. `times` are the series' local times, which only a rule keeps. */
function recordOf(
  update: EventBody,
  repeat: RepeatRule | null,
  removed: string[],
  times: LocalTimes,
): EventRecord {
  const { title, start, end, allDay, timeZone, people } = update;
  const localStart = repeat === null ? null : times.localStart;
  const localEnd = repeat === null ? null : times.localEnd;
  return { title, start, end, allDay, timeZone, people, repeat, removed, localStart, localEnd };
}

/**
 * What to store for a new event, or a one-off given a rule: the rule normalised on the start date,
 * with the series' local times. Null when the rule gives no date.
 */
export function recordOfNew(fields: EventBody): EventRecord | null {
  const startDate = toLocal(fields.start, fields.timeZone).date;
  const repeat = fields.repeat && normaliseRepeat(fields.repeat, startDate);
  if (repeat !== null && !ruleGivesDate(repeat, startDate)) return null;
  return recordOf(fields, repeat, [], localTimesOf(fields));
}

function isSameInstant(a: string | null, b: string | null): boolean {
  if (a === null || b === null) return a === b;
  return Date.parse(a) === Date.parse(b);
}

/** A change to more than one date, as far as its times go. */
interface SentTimes {
  /** Whether the start is still that of the occurrence that was changed. */
  isStartKept: boolean;
  /** What gives the series its times: the stored series when neither time changed. */
  source: SeriesRecord | (SeriesUpdate & LocalTimes);
}

/**
 * A start or an end the body leaves as the occurrence's stays the series' own local time, though a
 * clock change may have shifted the occurrence's.
 */
function sentTimes(series: SeriesRecord, update: SeriesUpdate, date: string): SentTimes {
  const occurrence = occurrenceTimes(series, date);
  const isSameKind = update.allDay === series.allDay;
  const isStartKept = isSameKind && isSameInstant(update.start, occurrence.start);
  const isEndKept = isSameKind && isSameInstant(update.end, occurrence.end);
  if (isStartKept && isEndKept) return { isStartKept, source: series };

  const typed = localTimesOf(update);
  const localStart = isStartKept ? series.localStart : typed.localStart;
  const localEnd = isEndKept ? series.localEnd : typed.localEnd;
  return { isStartKept, source: { ...update, localStart, localEnd } };
}

function isLastOfMonth(date: string): boolean {
  return monthIndexOf(addDays(date, DAYS_PER_WEEK)) !== monthIndexOf(date);
}

function isSameDays(a: readonly number[], b: readonly number[]): boolean {
  return a.length === b.length && a.every((day, index) => day === b[index]);
}

/** The rule a change to more than one date stores, when its date moves by `moved` days. */
function movedRule(stored: RepeatRule, sent: RepeatRule, moved: number, newDate: string): RepeatRule {
  const rule = normaliseRepeat(sent, newDate);
  if (moved === 0) return rule;
  if (rule.freq === "week" && stored.freq === "week" && isSameDays(rule.days, stored.days)) {
    const rotate = (day: number): number => (((day + moved) % DAYS_PER_WEEK) + DAYS_PER_WEEK) % DAYS_PER_WEEK;
    return { ...rule, days: rule.days.map(rotate).sort((a, b) => a - b) };
  }
  const wasLast = stored.monthBy === "weekday" && stored.nth === LAST_NTH;
  if (wasLast && rule.monthBy === "weekday" && isLastOfMonth(newDate)) {
    return { ...rule, nth: LAST_NTH };
  }
  return rule;
}

interface Move {
  occurrenceDate: string;
  newDate: string;
  moved: number;
}

/** The anchor date of a whole series under `rule`; undefined when no month up to 9999 has one. */
function movedAnchor(series: SeriesRecord, rule: RepeatRule, move: Move): string | undefined {
  const { occurrenceDate, newDate, moved } = move;
  const anchorDate = anchorDateOf(series);
  const isSameShape = rule.freq === series.repeat.freq && rule.monthBy === series.repeat.monthBy;
  if (moved === 0 && isSameShape) return anchorDate;

  const first = firstDate(series.repeat, anchorDate) ?? anchorDate;
  if (rule.freq === "day" || rule.freq === "week") return addDays(first, moved);

  const monthsMoved = monthIndexOf(newDate) - monthIndexOf(occurrenceDate);
  let month = monthIndexOf(first) + monthsMoved;
  let step = rule.every;
  if (rule.freq === "year") {
    const yearOf = (date: string): number => Math.floor(monthIndexOf(date) / MONTHS_PER_YEAR);
    const year = yearOf(first) + yearOf(newDate) - yearOf(occurrenceDate);
    month = year * MONTHS_PER_YEAR + (monthIndexOf(newDate) % MONTHS_PER_YEAR);
    step = rule.every * MONTHS_PER_YEAR;
  }
  // The rule's weekday is the new date's, which may not be the one it was stored with.
  for (; month < (LAST_YEAR + 1) * MONTHS_PER_YEAR; month += step) {
    const date = dateInMonth(month, rule, newDate);
    if (date !== null) return date;
  }
  return undefined;
}

const NO_DATE = "the rule gives no date";

/** A change to the whole series. */
function changeAll(series: SeriesRecord, update: SeriesUpdate, move: Move, source: SentTimes["source"]): UpdatedSeries | PlanFailure {
  const repeat = update.repeat && movedRule(series.repeat, update.repeat, move.moved, move.newDate);
  let anchorDate: string | undefined;
  if (repeat === null) {
    // The stored start need not be a date of the series, so the one-off starts at its first date.
    anchorDate = addDays(firstDate(series.repeat, anchorDateOf(series)) ?? anchorDateOf(series), move.moved);
  } else {
    anchorDate = movedAnchor(series, repeat, move);
  }
  if (anchorDate === undefined || (repeat !== null && !ruleGivesDate(repeat, anchorDate))) {
    return fail("repeat", NO_DATE);
  }
  const removed = repeat !== null && move.moved === 0 ? series.removed : [];
  const changed = { ...recordOf(update, repeat, removed, source), ...occurrenceTimes(source, anchorDate) };
  return { ok: true, series: keepIfDated(changed), isSeriesEdited: true, added: null };
}

/** A change to one date and those after it, when there are dates before it. */
function split(series: SeriesRecord, update: SeriesUpdate, move: Move, source: SentTimes["source"]): UpdatedSeries | PlanFailure {
  const { occurrenceDate, newDate, moved } = move;
  const repeat = update.repeat && movedRule(series.repeat, update.repeat, moved, newDate);
  const isCountUnchanged = repeat?.ends === "count" && repeat.count === series.repeat.count;
  if (repeat && isCountUnchanged && series.repeat.ends === "count") {
    const anchorDate = anchorDateOf(series);
    const past = datesBetween(series.repeat, anchorDate, anchorDate, addDays(occurrenceDate, -1)).length;
    repeat.count = (series.repeat.count ?? 0) - past;
  }
  if (repeat !== null && !ruleGivesDate(repeat, newDate)) return fail("repeat", NO_DATE);

  const carried = repeat !== null && moved === 0 ? series.removed.filter((date) => date >= occurrenceDate) : [];
  return {
    ok: true,
    // A move to an earlier date must not leave the old series showing on the new series' days.
    series: keepIfDated(endedBefore(series, newDate < occurrenceDate ? newDate : occurrenceDate)),
    isSeriesEdited: false,
    added: keepIfDated(recordOf(update, repeat, carried, source)),
  };
}

/**
 * What a change to part of a series stores. It refuses in the order scope, occurrence date, time
 * zone, rule. People are stored as sent: the caller normalises `people` of each record against the
 * series' stored people, and does so before it reports a refused `repeat`.
 */
export function planUpdate(series: SeriesRecord, update: SeriesUpdate): UpdatedSeries | PlanFailure {
  const target = findTarget(series, update);
  if (!target.ok) return target;
  const { scope, date } = target;

  if (scope === "one") {
    if (update.repeat !== null) return fail("repeat", "must be null for one event");
    return {
      ok: true,
      series: keepIfDated(withoutDate(series, date)),
      isSeriesEdited: false,
      added: recordOf(update, null, [], localTimesOf(update)),
    };
  }

  if (update.timeZone !== series.timeZone) return fail("timeZone", "must be the series' own zone");
  const { isStartKept, source } = sentTimes(series, update, date);
  const newDate = isStartKept ? date : toLocal(update.start, update.timeZone).date;
  const move = { occurrenceDate: date, newDate, moved: daysBetween(date, newDate) };

  if (scope === "following" && hasEarlierDate(series, date)) return split(series, update, move, source);
  return changeAll(series, update, move, source);
}

/** What a delete of part of a series leaves stored. */
export function planDelete(series: SeriesRecord, sent: SeriesTarget): ThinnedSeries | PlanFailure {
  const target = findTarget(series, sent);
  if (!target.ok) return target;
  const { scope, date } = target;

  if (scope === "one") return { ok: true, series: keepIfDated(withoutDate(series, date)) };
  if (scope === "following" && hasEarlierDate(series, date)) {
    return { ok: true, series: keepIfDated(endedBefore(series, date)) };
  }
  return { ok: true, series: null };
}
