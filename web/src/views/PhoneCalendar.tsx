import { Button } from "../components";
import { useConnection } from "../hooks/useConnection";
import { formatDate, isSameDay, weekDays } from "../lib/calendarDates";
import { groupByDay, toDayKey } from "../lib/groupByDay";
import { EventButton } from "./EventButton";
import type { ViewProps } from "./types";
import "./PhoneCalendar.css";

const WEEKDAY = new Intl.DateTimeFormat("en-US", { weekday: "short" });

/** The phone Calendar tab: a strip of the selected week's days and the selected day's events in time order. */
export function PhoneCalendar({ events, date, onSelectDate, onSelectEvent, onAddEvent }: ViewProps) {
  const { writesDisabled } = useConnection();
  const byDay = groupByDay(events);
  const dayEvents = byDay.get(toDayKey(date)) ?? [];
  const label = formatDate(date);
  const today = new Date();
  return (
    <div className="phone-calendar">
      <div role="group" aria-label="Days of the week" className="phone-calendar__strip">
        {weekDays(date).map((day) => {
          const classes = ["phone-calendar__day"];
          if (isSameDay(day, today)) classes.push("phone-calendar__day--today");
          return (
            <button
              key={toDayKey(day)}
              type="button"
              className={classes.join(" ")}
              aria-label={formatDate(day)}
              aria-pressed={isSameDay(day, date)}
              onClick={() => onSelectDate(day)}
            >
              <span aria-hidden="true" className="phone-calendar__weekday">
                {WEEKDAY.format(day)}
              </span>
              <span aria-hidden="true" className="phone-calendar__number">
                {day.getDate()}
              </span>
            </button>
          );
        })}
      </div>
      <ul aria-label={`Events on ${label}`} className="phone-calendar__list">
        {dayEvents.length === 0 ? (
          <li className="phone-calendar__empty">Nothing planned for this day.</li>
        ) : (
          dayEvents.map((event) => (
            <li key={event.id}>
              <EventButton event={event} showTime onSelect={onSelectEvent} />
            </li>
          ))
        )}
      </ul>
      <Button className="phone-calendar__nav" aria-label={`Add event on ${label}`} disabled={writesDisabled} onClick={() => onAddEvent(date)}>
        Add event
      </Button>
    </div>
  );
}
