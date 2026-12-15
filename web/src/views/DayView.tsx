import { Button, EditorBadge } from "../components";
import { formatDate, formatTimeText } from "../lib/calendarDates";
import { describeRepeat } from "../lib/describeRepeat";
import { peopleText } from "../lib/eventPeople";
import { eventKey, groupByDay, toDayKey } from "../lib/groupByDay";
import { firstName } from "../lib/people";
import { useSessionNames } from "../session/SessionContext";
import { EventButton } from "./EventButton";
import type { ViewProps } from "./types";
import "./DayView.css";

export type DayViewProps = Omit<ViewProps, "onSelectDate"> & {
  /** True while the day was never read, so it is not called empty. */
  isUnread?: boolean;
};

export function DayView({ events, date, onSelectEvent, onAddEvent, isUnread = false }: DayViewProps) {
  const dayEvents = groupByDay(events).get(toDayKey(date)) ?? [];
  const label = formatDate(date);
  const names = useSessionNames();
  return (
    <section aria-label={label} className="day-view">
      {dayEvents.length === 0 ? (
        <div className="day-view__empty">
          {!isUnread && <p className="day-view__empty-message">Nothing planned for this day.</p>}
          <Button onClick={() => onAddEvent(date)}>
            Add event
          </Button>
        </div>
      ) : (
        <ul aria-label={`Events on ${label}`} className="day-view__events">
          {dayEvents.map((item) => {
            const { event } = item;
            const editor = names.find((entry) => entry.id === event.updatedBy)?.name;
            return (
              <li key={eventKey(event)} className="day-view__row">
                <span className="day-view__time">{formatTimeText(item)}</span>
                <div className="day-view__chip">
                  <EventButton item={item} place="day" onSelect={onSelectEvent} />
                  {event.repeat && (
                    <div className="day-view__repeat">
                      {describeRepeat(event.repeat, event.occurrenceDate ?? toDayKey(new Date(event.start)))}
                    </div>
                  )}
                </div>
                <span className="day-view__who">{peopleText(event.people, names)}</span>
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
