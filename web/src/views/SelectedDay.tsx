import type { CalendarEvent } from "@calendar/shared";
import type { ReactNode } from "react";
import { formatSelectedDay } from "../lib/calendarDates";
import { groupByDay, toDayKey } from "../lib/groupByDay";
import { withFootageName } from "./CameraMark";

function countLabel(count: number): string {
  if (count === 0) return "Nothing planned";
  return count === 1 ? "1 event" : `${count} events`;
}

export interface SelectedDayProps {
  date: Date;
  events: readonly CalendarEvent[];
  /** True while the range was never read, so no count can be given. */
  isUnread?: boolean;
  /** The Events | Camera switch, shown under the title line. */
  modeSwitch?: ReactNode;
  /** True when the day has camera footage; its name is then added to the event count. */
  hasFootage?: boolean;
  /** Said in place of the event count, as the camera day says how many videos and images it has; null says nothing. */
  summary?: string | null;
}

/** The line above the view: the selected day and how many events it has. */
export function SelectedDay({ date, events, isUnread = false, modeSwitch, hasFootage = false, summary }: SelectedDayProps) {
  const count = groupByDay(events).get(toDayKey(date))?.length ?? 0;
  return (
    <>
      <div className="calendar-page__selected">
        <h2 className="calendar-page__selected-title">{formatSelectedDay(date)}</h2>
        {summary && <span className="calendar-page__selected-count">{summary}</span>}
        {summary === undefined && !isUnread && (
          <span className="calendar-page__selected-count">{withFootageName(countLabel(count), hasFootage)}</span>
        )}
      </div>
      {modeSwitch}
    </>
  );
}
