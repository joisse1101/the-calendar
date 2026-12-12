import { Button, categoryLabel, EditorBadge } from "../components";
import { useConnection } from "../hooks/useConnection";
import { formatDate, formatEventTime } from "../lib/calendarDates";
import { groupByDay, toDayKey } from "../lib/groupByDay";
import { firstName } from "../lib/people";
import { EventButton } from "./EventButton";
import type { ViewProps } from "./types";
import "./DayView.css";

export type DayViewProps = Omit<ViewProps, "onSelectDate"> & {
  /** Event id -> name of its last editor, named in each row. */
  lastEditors?: ReadonlyMap<number, string>;
};

export function DayView({ events, date, onSelectEvent, onAddEvent, lastEditors }: DayViewProps) {
  const { writesDisabled } = useConnection();
  const dayEvents = groupByDay(events).get(toDayKey(date)) ?? [];
  const label = formatDate(date);
  return (
    <section aria-label={label} className="day-view">
      {dayEvents.length === 0 ? (
        <div className="day-view__empty">
          <p className="day-view__empty-message">Nothing planned for this day.</p>
          <Button disabled={writesDisabled} onClick={() => onAddEvent(date)}>
            Add event
          </Button>
        </div>
      ) : (
        <ul aria-label={`Events on ${label}`} className="day-view__events">
          {dayEvents.map((event) => {
            const editor = lastEditors?.get(event.id);
            return (
              <li key={event.id} className="day-view__row">
                <span className="day-view__time">{formatEventTime(event)}</span>
                <div className="day-view__chip">
                  <EventButton event={event} onSelect={onSelectEvent} />
                </div>
                <span className="day-view__category">{categoryLabel(event.category)}</span>
                {editor && (
                  <div className="day-view__by">
                    <EditorBadge name={editor} size="sm" />
                    <span>Last changed by {firstName(editor)}</span>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
