import { Button } from "../components";
import { formatDate, isSameDay, weekDays } from "../lib/calendarDates";
import { eventKey, groupByDay, toDayKey } from "../lib/groupByDay";
import { inLanes, weekLanes, weekRun } from "../lib/lanes";
import { CameraMark, withFootageName, type FootageDays } from "./CameraMark";
import { EventButton, EventGap } from "./EventButton";
import type { ViewProps } from "./types";
import "./WeekView.css";

const WEEKDAY = new Intl.DateTimeFormat("en-US", { weekday: "short" });

export type WeekViewProps = ViewProps & {
  /** True while the week was never read, so it is not called empty. */
  isUnread?: boolean;
  /** The days with camera footage, which get a mark; absent while the feed is not on. */
  footageDays?: FootageDays;
};

export function WeekView({ events, date, onSelectDate, onSelectEvent, onAddEvent, isUnread = false, footageDays }: WeekViewProps) {
  const byDay = groupByDay(events);
  const days = weekDays(date);
  const segments = weekLanes(byDay, days[0]);
  const today = new Date();
  const isEmptyWeek = !isUnread && days.every((day) => !byDay.has(toDayKey(day)));
  return (
    <div className="week-view">
      {isEmptyWeek && (
        <div className="week-view__note">
          <span>Nothing planned this week.</span>
          <Button onClick={() => onAddEvent(date)}>
            Add event
          </Button>
        </div>
      )}
      <div className="week-view__columns">
        {days.map((day, column) => {
          const label = formatDate(day);
          const hasFootage = footageDays?.has(toDayKey(day)) ?? false;
          const columnClass = isSameDay(day, date) ? "week-view__day week-view__day--selected" : "week-view__day";
          const numberClass = isSameDay(day, today) ? "week-view__date week-view__date--today" : "week-view__date";
          return (
            <section key={toDayKey(day)} aria-label={label} className={columnClass}>
              <h3 className="week-view__heading">
                <span className="week-view__weekday" aria-hidden="true">
                  {WEEKDAY.format(day)}
                </span>
                <button
                  type="button"
                  className={numberClass}
                  aria-label={withFootageName(label, hasFootage)}
                  aria-current={isSameDay(day, today) ? "date" : undefined}
                  aria-pressed={isSameDay(day, date)}
                  onClick={() => onSelectDate(day)}
                >
                  {day.getDate()}
                </button>
                {hasFootage && <CameraMark />}
              </h3>
              <ul aria-label={`Events on ${label}`} className="week-view__events">
                {inLanes(byDay.get(toDayKey(day)) ?? [], segments).map((item, lane) =>
                  item ? (
                    <li key={eventKey(item.event)} className="week-view__event">
                      <EventButton item={item} place="week" run={weekRun(item, column)} onSelect={onSelectEvent} />
                    </li>
                  ) : (
                    <li key={`gap-${lane}`} aria-hidden="true" className="week-view__event">
                      <EventGap item={segments.find((segment) => segment.lane === lane)?.item} />
                    </li>
                  ),
                )}
              </ul>
            </section>
          );
        })}
      </div>
    </div>
  );
}
