/*
 * The rows of the month, week and phone grids. A multi-day event keeps one lane for its whole
 * week, Monday to Sunday, so it stays on one line from day to day.
 */
import { addDays } from "./calendarDates";
import { eventKey, toDayKey, type DayItem } from "./groupByDay";

const WEEK_DAYS = 7;

/** The part of a multi-day event inside one week. */
export interface LaneSegment {
  /** The event on the first of these days. */
  item: DayItem;
  /** The row, from 0; the first one free when the segment starts. */
  lane: number;
  /** The first day, 0 for Monday. */
  column: number;
  /** How many days of the week it covers. */
  span: number;
}

export function weekLanes(byDay: ReadonlyMap<string, readonly DayItem[]>, monday: Date): LaneSegment[] {
  const segments: LaneSegment[] = [];
  const laneEnds: number[] = [];
  const placed = new Set<string>();
  for (let column = 0; column < WEEK_DAYS; column += 1) {
    for (const item of byDay.get(toDayKey(addDays(monday, column))) ?? []) {
      if (item.days === 1 || placed.has(eventKey(item.event))) continue;
      placed.add(eventKey(item.event));
      let lane = 0;
      while (laneEnds[lane] >= column) lane += 1;
      const span = Math.min(item.days - item.day + 1, WEEK_DAYS - column);
      laneEnds[lane] = column + span - 1;
      segments.push({ item, lane, column, span });
    }
  }
  return segments;
}

/** A day's items in lane order, with a gap (null) where another day of the week uses the lane. */
export function inLanes(items: readonly DayItem[], segments: readonly LaneSegment[]): (DayItem | null)[] {
  const rows: (DayItem | null)[] = [];
  const rest: DayItem[] = [];
  for (const item of items) {
    const segment = segments.find((entry) => eventKey(entry.item.event) === eventKey(item.event));
    if (segment) rows[segment.lane] = item;
    else rest.push(item);
  }
  // Array.from also fills the holes a skipped lane leaves.
  return [...Array.from(rows, (row) => row ?? null), ...rest];
}

/** How a day's chip joins the chips beside it. */
export interface ChipRun {
  /** True under a month bar that started on an earlier day of the week. */
  isCovered: boolean;
  /** Days the chip is drawn over. */
  span: number;
  /** The chip reaches back to the day before. */
  fromPrevious: boolean;
  /** The chip reaches on to the day after. */
  toNext: boolean;
}

/** A week chip: joined to its neighbours where the event carries on within the week. */
export function weekRun({ day, days }: DayItem, column: number): ChipRun {
  return {
    isCovered: false,
    span: 1,
    fromPrevious: day > 1 && column > 0,
    toNext: day < days && column < WEEK_DAYS - 1,
  };
}

/** A month chip: the first of a run in each week is drawn over all the run's days of that week. */
export function monthRun(item: DayItem, column: number): ChipRun {
  if (item.days === 1 || (item.day > 1 && column > 0)) {
    return { ...weekRun(item, column), isCovered: item.days > 1 };
  }
  const span = Math.min(item.days - item.day + 1, WEEK_DAYS - column);
  // A bar over several days says whether the event goes on beyond the week.
  const carries = span > 1 ? { fromPrevious: item.day > 1, toNext: item.day + span - 1 < item.days } : weekRun(item, column);
  return { isCovered: false, span, fromPrevious: carries.fromPrevious, toNext: carries.toNext };
}
