import { Button } from "../components";
import { useConnection } from "../hooks/useConnection";
import { formatDate } from "../lib/calendarDates";
import { groupByDay, toDayKey } from "../lib/groupByDay";
import { EventButton } from "./EventButton";
import type { ViewProps } from "./types";
import "./DayView.css";

export type DayViewProps = Omit<ViewProps, "onSelectDate">;

export function DayView({ events, date, onSelectEvent, onAddEvent }: DayViewProps) {
  const { writesDisabled } = useConnection();
  const dayEvents = groupByDay(events).get(toDayKey(date)) ?? [];
  const label = formatDate(date);
  return (
    <section aria-label={label} className="day-view">
      <h3 className="day-view__heading">{label}</h3>
      {dayEvents.length === 0 ? (
        <p className="day-view__empty">No events on this day.</p>
      ) : (
        <ul aria-label={`Events on ${label}`} className="day-view__events">
          {dayEvents.map((event) => (
            <li key={event.id}>
              <EventButton event={event} showTime onSelect={onSelectEvent} />
            </li>
          ))}
        </ul>
      )}
      <Button disabled={writesDisabled} onClick={() => onAddEvent(date)}>
        Add event
      </Button>
    </section>
  );
}
