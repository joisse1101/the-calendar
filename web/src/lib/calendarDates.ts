import type { CalendarEvent } from "@calendar/shared";
import type { DateRange } from "../api/client";
import type { DayItem } from "./groupByDay";

/** Local midnight of the date's day. */
export function startOfDay(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

export function addDays(date: Date, days: number): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() + days);
}

/** Moves by whole months; a day past the end of the target month lands on its last day. */
export function addMonths(date: Date, months: number): Date {
  const first = new Date(date.getFullYear(), date.getMonth() + months, 1);
  const lastDay = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate();
  return new Date(first.getFullYear(), first.getMonth(), Math.min(date.getDate(), lastDay));
}

/** The Monday of the date's week. */
export function startOfWeek(date: Date): Date {
  return addDays(startOfDay(date), -((date.getDay() + 6) % 7));
}

const DAY_MS = 24 * 3_600_000;

/** Calendar days from one local day to another; counted in UTC so a clock change does not matter. */
export function daysBetween(from: Date, to: Date): number {
  const day = (date: Date) => Date.UTC(date.getFullYear(), date.getMonth(), date.getDate());
  return Math.round((day(to) - day(from)) / DAY_MS);
}

export function isSameDay(a: Date, b: Date): boolean {
  return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
}

/** Days shown by the month grid: whole weeks, Monday to Sunday, covering the month. */
export function monthGridDays(date: Date): Date[] {
  const first = new Date(date.getFullYear(), date.getMonth(), 1);
  const last = new Date(date.getFullYear(), date.getMonth() + 1, 0);
  const start = startOfWeek(first);
  const end = addDays(startOfWeek(last), 6);
  const days: Date[] = [];
  for (let day = start; day <= end; day = addDays(day, 1)) days.push(day);
  return days;
}

export function weekDays(date: Date): Date[] {
  const start = startOfWeek(date);
  return Array.from({ length: 7 }, (_, i) => addDays(start, i));
}

/** ISO range from the first instant of `first` to the last instant of `last` (local days). */
export function dayRange(first: Date, last: Date): DateRange {
  const to = addDays(startOfDay(last), 1).getTime() - 1;
  return { from: startOfDay(first).toISOString(), to: new Date(to).toISOString() };
}

const DATE_FORMAT = new Intl.DateTimeFormat("en-US", { weekday: "long", year: "numeric", month: "long", day: "numeric" });
const MONTH_FORMAT = new Intl.DateTimeFormat("en-US", { month: "long", year: "numeric" });

export function formatDate(date: Date): string {
  return DATE_FORMAT.format(date);
}

export function formatMonth(date: Date): string {
  return MONTH_FORMAT.format(date);
}

const DAY_MONTH_YEAR = { day: "numeric", month: "long", year: "numeric" } as const;
const DAY_TITLE_FORMAT = new Intl.DateTimeFormat("en-GB", DAY_MONTH_YEAR);
const WEEKDAY_FORMAT = new Intl.DateTimeFormat("en-US", { weekday: "long" });
const LONG_MONTH_FORMAT = new Intl.DateTimeFormat("en-US", { month: "long" });
const SHORT_MONTH_FORMAT = new Intl.DateTimeFormat("en-US", { month: "short" });

/** A day as a period title: "12 December 2026". */
export function formatDayTitle(date: Date): string {
  return DAY_TITLE_FORMAT.format(date);
}

/** A day in short: "12 Dec". */
export function formatShortDay(date: Date): string {
  return `${date.getDate()} ${SHORT_MONTH_FORMAT.format(date)}`;
}

const SHORT_WEEKDAY_FORMAT = new Intl.DateTimeFormat("en-US", { weekday: "short" });

/** A day as a phone header title: "Sat 12 Dec". */
export function formatShortDayTitle(date: Date): string {
  return `${SHORT_WEEKDAY_FORMAT.format(date)} ${formatShortDay(date)}`;
}

/** The week of the date without its year: "7 to 13 Dec", with the start month when it differs. */
export function formatWeekSpan(date: Date): string {
  const days = weekDays(date);
  const monday = days[0];
  const sunday = days[days.length - 1];
  const startMonth = monday.getMonth() === sunday.getMonth() ? "" : ` ${SHORT_MONTH_FORMAT.format(monday)}`;
  return `${monday.getDate()}${startMonth} to ${formatShortDay(sunday)}`;
}

/** The week of the date as a period title: "7 to 13 Dec 2026". */
export function formatWeekTitle(date: Date): string {
  const days = weekDays(date);
  return `${formatWeekSpan(date)} ${days[days.length - 1].getFullYear()}`;
}

/** The selected day's heading: "Saturday 12 December". */
export function formatSelectedDay(date: Date): string {
  return `${WEEKDAY_FORMAT.format(date)} ${date.getDate()} ${LONG_MONTH_FORMAT.format(date)}`;
}

function formatClock(date: Date): string {
  return `${String(date.getHours()).padStart(2, "0")}:${String(date.getMinutes()).padStart(2, "0")}`;
}

/** Local start time as HH:MM, or "All day". */
export function formatEventTime(event: CalendarEvent): string {
  if (event.allDay) return "All day";
  return formatClock(new Date(event.start));
}

/** A timed event's end as HH:MM, only when it is later than the start and on the same local day. */
export function shownEnd(event: Pick<CalendarEvent, "start" | "end" | "allDay">): string | null {
  if (event.allDay || event.end === null) return null;
  const start = new Date(event.start);
  const end = new Date(event.end);
  return end > start && isSameDay(start, end) ? formatClock(end) : null;
}

/** "All day", "10:00" or "10:00 to 11:00", with ", day n of m" for a multi-day item. */
export function formatTimeText({ event, day, days }: DayItem): string {
  const end = shownEnd(event);
  const time = end ? `${formatEventTime(event)} to ${end}` : formatEventTime(event);
  return days > 1 ? `${time}, day ${day} of ${days}` : time;
}

/** A week chip's time: "10:00–11:00", "10:00", "All day" or "Day n of m". */
export function formatWeekChipTime({ event, day, days }: DayItem): string {
  if (days > 1) return `Day ${day} of ${days}`;
  const end = shownEnd(event);
  return end ? `${formatEventTime(event)}–${end}` : formatEventTime(event);
}
