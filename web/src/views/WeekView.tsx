import { Button } from "../components";
import { useConnection } from "../hooks/useConnection";
import { formatDate, isSameDay, weekDays } from "../lib/calendarDates";
import { groupByDay, toDayKey } from "../lib/groupByDay";
import { EventButton } from "./EventButton";
import type { ViewProps } from "./types";
import "./WeekView.css";

export function WeekView({ events, date, onSelectDate, onSelectEvent, onAddEvent }: ViewProps) {
  const { writesDisabled } = useConnection();
  const byDay = groupByDay(events);
  return (
    <div className="week-view">
      {weekDays(date).map((day) => {
        const dayEvents = byDay.get(toDayKey(day)) ?? [];
        const label = formatDate(day);
        return (
          <section
            key={toDayKey(day)}
            aria-label={label}
            className={isSameDay(day, date) ? "week-view__day week-view__day--selected" : "week-view__day"}
          >
            <h3 className="week-view__heading">
              <button type="button" className="week-view__date" onClick={() => onSelectDate(day)}>
                {label}
              </button>
            </h3>
            <ul aria-label={`Events on ${label}`} className="week-view__events">
              {dayEvents.length === 0 ? (
                <li className="week-view__empty">No events</li>
              ) : (
                dayEvents.map((event) => (
                  <li key={event.id}>
                    <EventButton event={event} showTime onSelect={onSelectEvent} />
                  </li>
                ))
              )}
            </ul>
            <Button aria-label={`Add event on ${label}`} disabled={writesDisabled} onClick={() => onAddEvent(day)}>
              Add
            </Button>
          </section>
        );
      })}
    </div>
  );
}
