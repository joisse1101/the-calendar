import { Button, categoryStyle, EditorBadge, Legend } from "../components";
import { formatDate, formatMonth, formatShortDay, formatWeekTitle, isSameDay, monthGridDays, weekDays } from "../lib/calendarDates";
import { groupByDay, toDayKey } from "../lib/groupByDay";
import { EventButton } from "./EventButton";
import { SelectedDay } from "./SelectedDay";
import type { ViewProps } from "./types";
import { useGridFocus } from "./useGridFocus";
import "./PhoneCalendar.css";

const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
/** A day shows at most this many category dots. */
const DAY_DOT_LIMIT = 3;

export interface PhoneCalendarProps extends ViewProps {
  view: "month" | "week";
  /** Event id -> name of its last editor, shown as a badge beside the event. */
  lastEditors?: ReadonlyMap<number, string>;
  /** True while the range was never read, so the day is not called empty. */
  isUnread?: boolean;
}

function dayLabel(day: Date, count: number): string {
  if (count === 0) return formatDate(day);
  return `${formatDate(day)}, ${count} ${count === 1 ? "event" : "events"}`;
}

/** The phone Calendar tab: a grid of the month or week, the chosen day's events and the add button. */
export function PhoneCalendar({ view, events, date, lastEditors, isUnread = false, onSelectDate, onSelectEvent, onAddEvent }: PhoneCalendarProps) {
  const days = view === "month" ? monthGridDays(date) : weekDays(date);
  const byDay = groupByDay(events);
  const dayEvents = byDay.get(toDayKey(date)) ?? [];
  const today = new Date();
  const keys = days.map(toDayKey);
  const { activeKey, setFocusKey, registerDay, moveByKey } = useGridFocus(keys, toDayKey(date));
  const rows = Array.from({ length: days.length / 7 }, (_, r) => days.slice(r * 7, r * 7 + 7));

  return (
    <div className="phone-calendar">
      <div role="grid" aria-label={view === "month" ? formatMonth(date) : formatWeekTitle(date)} className="phone-calendar__grid">
        <div role="row" className="phone-calendar__row">
          {WEEKDAYS.map((name) => (
            <div key={name} role="columnheader" className="phone-calendar__weekday">
              {name}
            </div>
          ))}
        </div>
        {rows.map((row) => (
          <div role="row" key={toDayKey(row[0])} className="phone-calendar__row">
            {row.map((day) => {
              const key = toDayKey(day);
              const eventsOfDay = byDay.get(key) ?? [];
              const isOutside = view === "month" && day.getMonth() !== date.getMonth();
              const classes = ["phone-calendar__cell"];
              if (isOutside) classes.push("phone-calendar__cell--outside");
              return (
                <div key={key} role="gridcell" aria-selected={isSameDay(day, date)} className={classes.join(" ")}>
                  <button
                    type="button"
                    className="phone-calendar__day"
                    aria-label={dayLabel(day, eventsOfDay.length)}
                    aria-current={isSameDay(day, today) ? "date" : undefined}
                    tabIndex={key === activeKey ? 0 : -1}
                    ref={registerDay(key)}
                    onClick={() => {
                      setFocusKey(key);
                      onSelectDate(day);
                    }}
                    onKeyDown={(event) => moveByKey(event, keys.indexOf(key))}
                  >
                    <span aria-hidden="true" className="phone-calendar__number">
                      {day.getDate()}
                    </span>
                    <span aria-hidden="true" className="phone-calendar__dots">
                      {eventsOfDay.slice(0, DAY_DOT_LIMIT).map((event) => (
                        <span key={event.id} className={`legend__swatch legend__swatch--${categoryStyle(event.category)}`} />
                      ))}
                    </span>
                  </button>
                </div>
              );
            })}
          </div>
        ))}
      </div>
      <div className="phone-calendar__legend">
        <Legend />
      </div>
      <section className="phone-calendar__section">
        <SelectedDay date={date} events={events} isUnread={isUnread} />
        {dayEvents.length === 0 ? (
          !isUnread && <p className="phone-calendar__empty">Nothing planned for this day.</p>
        ) : (
          <ul aria-label={`Events on ${formatDate(date)}`} className="phone-calendar__list">
            {dayEvents.map((event) => {
              const editor = lastEditors?.get(event.id);
              return (
                <li key={event.id} className="phone-calendar__event">
                  <EventButton event={event} showTime onSelect={onSelectEvent} />
                  {editor && <EditorBadge name={editor} size="sm" />}
                </li>
              );
            })}
          </ul>
        )}
      </section>
      <div className="phone-calendar__footer">
        <Button variant="primary" className="phone-calendar__add" onClick={() => onAddEvent(date)}>
          Add event on {formatShortDay(date)}
        </Button>
      </div>
    </div>
  );
}
