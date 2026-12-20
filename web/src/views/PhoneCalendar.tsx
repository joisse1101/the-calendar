import type { CalendarEvent, SessionName } from "@calendar/shared";
import type { ReactNode } from "react";
import { Button } from "../components";
import { formatDate, formatMonth, formatShortDay, formatWeekTitle, isSameDay, monthGridDays, weekDays } from "../lib/calendarDates";
import { countFittingDots, dotColourClasses, peopleWords, type ColourClass } from "../lib/eventPeople";
import { eventKey, groupByDay, toDayKey, type DayItem } from "../lib/groupByDay";
import { weekLanes, type LaneSegment } from "../lib/lanes";
import { useSessionNames } from "../session/SessionContext";
import { CameraKeyLine, CameraMark, withFootageName, type FootageDays } from "./CameraMark";
import { EventButton } from "./EventButton";
import { PhoneBand } from "./PhoneBand";
import { hardStops, PEOPLE_COLOURS } from "./phoneColours";
import { SelectedDay } from "./SelectedDay";
import type { ViewProps } from "./types";
import { useGridFocus } from "./useGridFocus";
import "./PhoneCalendar.css";

const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
/** A week holds this many bands over one day; a further multi-day event is a dot. */
const BAND_LANES = 2;

/** Equal slices of a circle, one colour each, with hard edges. */
function splitFill(classes: readonly ColourClass[]): string {
  const colours = classes.map((colourClass) => PEOPLE_COLOURS[colourClass]);
  return `conic-gradient(${hardStops(colours, 360, "deg")})`;
}

/** How many band rows cross a day; its dots move down past them. */
function bandRowsUnder(bands: readonly LaneSegment[], column: number): number {
  const crossing = bands.filter((band) => band.column <= column && column < band.column + band.span);
  return Math.max(0, ...crossing.map((band) => band.lane + 1));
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
        <EventDot key={eventKey(event)} people={event.people} names={names} />
      ))}
      {hiddenCount > 0 && <span className="phone-calendar__more">+{hiddenCount}</span>}
    </span>
  );
}

export interface PhoneCalendarProps extends ViewProps {
  view: "month" | "week";
  /** True while the range was never read, so the day is not called empty. */
  isUnread?: boolean;
  /** The Events | Camera switch for the chosen day; absent when no camera feed is set up. */
  modeSwitch?: ReactNode;
  /** The days with camera footage, which get a mark and a key line; absent while the feed is not on. */
  footageDays?: FootageDays;
}

/** The date, the number of events, who they are for and, for each multi-day one, its day. */
function eventsLabel(day: Date, items: readonly DayItem[], names: readonly SessionName[]): string {
  if (items.length === 0) return formatDate(day);
  const count = `${items.length} ${items.length === 1 ? "event" : "events"}`;
  const who = new Set(items.flatMap(({ event }) => peopleWords(event.people, names)));
  const runs = items.filter((item) => item.days > 1).map((item) => `, ${item.event.title}, day ${item.day} of ${item.days}`);
  return `${formatDate(day)}, ${count}, for ${[...who].join(", ")}${runs.join("")}`;
}

function dayLabel(day: Date, items: readonly DayItem[], names: readonly SessionName[], hasFootage: boolean): string {
  return withFootageName(eventsLabel(day, items, names), hasFootage);
}

/** The phone Calendar tab: a grid of the month or week, the chosen day's events and the add button. */
export function PhoneCalendar({
  view,
  events,
  date,
  isUnread = false,
  modeSwitch,
  footageDays,
  onSelectDate,
  onSelectEvent,
  onAddEvent,
}: PhoneCalendarProps) {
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
      {footageDays && <CameraKeyLine isPhone />}
      <div role="grid" aria-label={view === "month" ? formatMonth(date) : formatWeekTitle(date)} className="phone-calendar__grid">
        <div role="row" className="phone-calendar__row">
          {WEEKDAYS.map((name) => (
            <div key={name} role="columnheader" className="phone-calendar__weekday">
              {name}
            </div>
          ))}
        </div>
        {rows.map((row) => {
          const bands = weekLanes(byDay, row[0]).filter((segment) => segment.lane < BAND_LANES);
          const bandedIds = new Set(bands.map((band) => eventKey(band.item.event)));
          return (
            <div role="row" key={toDayKey(row[0])} className="phone-calendar__row phone-calendar__week">
              {row.map((day, column) => {
                const key = toDayKey(day);
                const items = byDay.get(key) ?? [];
                const hasFootage = footageDays?.has(key) ?? false;
                const dotted = items.map((item) => item.event).filter((event) => !bandedIds.has(eventKey(event)));
                const isOutside = view === "month" && day.getMonth() !== date.getMonth();
                const bandRows = bandRowsUnder(bands, column);
                const classes = ["phone-calendar__cell"];
                if (isOutside) classes.push("phone-calendar__cell--outside");
                if (bandRows > 0) classes.push(`phone-calendar__cell--under-${bandRows}`);
                return (
                  <div
                    key={key}
                    role="gridcell"
                    aria-selected={isSameDay(day, date)}
                    className={classes.join(" ")}
                    // Named, or the bands, which are placed first, would push the cells aside.
                    style={{ gridColumn: column + 1 }}
                  >
                    <button
                      type="button"
                      className="phone-calendar__day"
                      aria-label={dayLabel(day, items, names, hasFootage)}
                      aria-current={isSameDay(day, today) ? "date" : undefined}
                      tabIndex={key === activeKey ? 0 : -1}
                      ref={registerDay(key)}
                      onClick={() => {
                        setFocusKey(key);
                        onSelectDate(day);
                      }}
                      onKeyDown={(event) => moveByKey(event, keys.indexOf(key))}
                    >
                      <span aria-hidden="true" className="phone-calendar__numline">
                        <span className="phone-calendar__number">{day.getDate()}</span>
                        {hasFootage && <CameraMark />}
                      </span>
                      <DayDots events={dotted} names={names} />
                    </button>
                  </div>
                );
              })}
              {bands.map((band) => (
                <PhoneBand key={eventKey(band.item.event)} segment={band} names={names} />
              ))}
            </div>
          );
        })}
      </div>
      <section className="phone-calendar__section">
        <SelectedDay date={date} events={events} isUnread={isUnread} hasFootage={footageDays?.has(toDayKey(date))} modeSwitch={modeSwitch} />
        {dayEvents.length === 0 && !isUnread && (
          <p className="phone-calendar__empty">Nothing planned for this day.</p>
        )}
        {dayEvents.length > 0 && (
          <ul aria-label={`Events on ${formatDate(date)}`} className="phone-calendar__list">
            {dayEvents.map((item) => (
              <li key={eventKey(item.event)} className="phone-calendar__event">
                <EventButton item={item} place="list" onSelect={onSelectEvent} />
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
