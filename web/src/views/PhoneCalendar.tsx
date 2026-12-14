import type { CalendarEvent, SessionName } from "@calendar/shared";
import { Button } from "../components";
import { formatDate, formatMonth, formatShortDay, formatWeekTitle, isSameDay, monthGridDays, weekDays } from "../lib/calendarDates";
import { countFittingDots, dotColourClasses, peopleWords, type ColourClass } from "../lib/eventPeople";
import { groupByDay, toDayKey } from "../lib/groupByDay";
import { useSessionNames } from "../session/SessionContext";
import { EventButton } from "./EventButton";
import { SelectedDay } from "./SelectedDay";
import type { ViewProps } from "./types";
import { useGridFocus } from "./useGridFocus";
import "./PhoneCalendar.css";

const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

/** The colour token behind each colour class, for a dot split between people. */
const DOT_COLOURS: Record<ColourClass, string> = {
  p0: "var(--editor-0)",
  p1: "var(--editor-1)",
  p2: "var(--editor-2)",
  p3: "var(--editor-3)",
  "p-all": "var(--brand-accent)",
  "p-many": "var(--muted-ink)",
};

/** Equal slices of a circle, one colour each, with hard edges. */
function splitFill(classes: readonly ColourClass[]): string {
  const slice = 360 / classes.length;
  const stops = classes.map((colourClass, index) => `${DOT_COLOURS[colourClass]} ${index * slice}deg ${(index + 1) * slice}deg`);
  return `conic-gradient(${stops.join(", ")})`;
}

/** One event: a dot in its person's colour, split when shared and drawn long for Everyone. */
function EventDot({ people, names }: { people: readonly number[]; names: readonly SessionName[] }) {
  const colours = dotColourClasses(people, names);
  const classes = ["phone-calendar__dot"];
  if (people.length === 0) classes.push("phone-calendar__dot--everyone");
  if (colours.length === 1) classes.push(colours[0]);
  const style = colours.length > 1 ? { background: splitFill(colours) } : undefined;
  return <span className={classes.join(" ")} style={style} />;
}

/** The dots of a day, with "+N" for the events that have no room. */
function DayDots({ events, names }: { events: readonly CalendarEvent[]; names: readonly SessionName[] }) {
  const shown = countFittingDots(events.map((event) => event.people.length === 0));
  const hiddenCount = events.length - shown;
  return (
    <span aria-hidden="true" className="phone-calendar__dots">
      {events.slice(0, shown).map((event) => (
        <EventDot key={event.id} people={event.people} names={names} />
      ))}
      {hiddenCount > 0 && <span className="phone-calendar__more">+{hiddenCount}</span>}
    </span>
  );
}

export interface PhoneCalendarProps extends ViewProps {
  view: "month" | "week";
  /** True while the range was never read, so the day is not called empty. */
  isUnread?: boolean;
}

function dayLabel(day: Date, events: readonly CalendarEvent[], names: readonly SessionName[]): string {
  if (events.length === 0) return formatDate(day);
  const count = `${events.length} ${events.length === 1 ? "event" : "events"}`;
  const who = new Set(events.flatMap((event) => peopleWords(event.people, names)));
  return `${formatDate(day)}, ${count}, for ${[...who].join(", ")}`;
}

/** The phone Calendar tab: a grid of the month or week, the chosen day's events and the add button. */
export function PhoneCalendar({ view, events, date, isUnread = false, onSelectDate, onSelectEvent, onAddEvent }: PhoneCalendarProps) {
  const days = view === "month" ? monthGridDays(date) : weekDays(date);
  const byDay = groupByDay(events);
  const names = useSessionNames();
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
                    aria-label={dayLabel(day, eventsOfDay, names)}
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
                    <DayDots events={eventsOfDay} names={names} />
                  </button>
                </div>
              );
            })}
          </div>
        ))}
      </div>
      <section className="phone-calendar__section">
        <SelectedDay date={date} events={events} isUnread={isUnread} />
        {dayEvents.length === 0 ? (
          !isUnread && <p className="phone-calendar__empty">Nothing planned for this day.</p>
        ) : (
          <ul aria-label={`Events on ${formatDate(date)}`} className="phone-calendar__list">
            {dayEvents.map((event) => (
              <li key={event.id} className="phone-calendar__event">
                <EventButton event={event} place="list" onSelect={onSelectEvent} />
              </li>
            ))}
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
