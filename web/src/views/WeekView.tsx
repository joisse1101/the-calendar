import { Button, EditorBadge } from "../components";
import { useConnection } from "../hooks/useConnection";
import { formatDate, isSameDay, weekDays } from "../lib/calendarDates";
import { groupByDay, toDayKey } from "../lib/groupByDay";
import { firstName } from "../lib/people";
import { EventButton } from "./EventButton";
import type { ViewProps } from "./types";
import "./WeekView.css";

const WEEKDAY = new Intl.DateTimeFormat("en-US", { weekday: "short" });

export type WeekViewProps = ViewProps & {
  /** Event id -> name of its last editor, shown under each event. */
  lastEditors?: ReadonlyMap<number, string>;
};

export function WeekView({ events, date, onSelectDate, onSelectEvent, onAddEvent, lastEditors }: WeekViewProps) {
  const { writesDisabled } = useConnection();
  const byDay = groupByDay(events);
  const days = weekDays(date);
  const today = new Date();
  const isEmptyWeek = days.every((day) => !byDay.has(toDayKey(day)));
  return (
    <div className="week-view">
      {isEmptyWeek && (
        <div className="week-view__note">
          <span>Nothing planned this week.</span>
          <Button disabled={writesDisabled} onClick={() => onAddEvent(date)}>
            Add event
          </Button>
        </div>
      )}
      <div className="week-view__columns">
        {days.map((day) => {
          const label = formatDate(day);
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
                  aria-label={label}
                  aria-current={isSameDay(day, today) ? "date" : undefined}
                  aria-pressed={isSameDay(day, date)}
                  onClick={() => onSelectDate(day)}
                >
                  {day.getDate()}
                </button>
              </h3>
              <ul aria-label={`Events on ${label}`} className="week-view__events">
                {(byDay.get(toDayKey(day)) ?? []).map((event) => {
                  const editor = lastEditors?.get(event.id);
                  return (
                    <li key={event.id} className="week-view__event">
                      <EventButton event={event} showTime onSelect={onSelectEvent} />
                      {editor && (
                        <div className="week-view__by">
                          <EditorBadge name={editor} size="sm" />
                          {/* The badge already announces the full name. */}
                          <span aria-hidden="true">{firstName(editor)}</span>
                        </div>
                      )}
                    </li>
                  );
                })}
              </ul>
            </section>
          );
        })}
      </div>
    </div>
  );
}
