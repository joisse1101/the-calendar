import type { KeyboardEvent } from "react";
import { EditorBadge } from "../components";
import { formatDate, formatMonth, isSameDay, monthGridDays } from "../lib/calendarDates";
import { groupByDay, toDayKey } from "../lib/groupByDay";
import { EventButton } from "./EventButton";
import type { ViewProps } from "./types";
import { useGridFocus } from "./useGridFocus";
import "./MonthView.css";

const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
/** A cell lists this many events; the rest are behind its "+N more" button. */
const CELL_EVENT_LIMIT = 3;

export type MonthViewProps = Omit<ViewProps, "onAddEvent"> & {
  /** Event id -> name of its last editor; each event shows it as a badge that CSS hides below desktop width. */
  lastEditors?: ReadonlyMap<number, string>;
  /** Called by "+N more" to open a day in full. */
  onOpenDay: (date: Date) => void;
};

export function MonthView({ events, date, onSelectDate, onSelectEvent, onOpenDay, lastEditors }: MonthViewProps) {
  const days = monthGridDays(date);
  const byDay = groupByDay(events);
  const today = new Date();
  const keys = days.map(toDayKey);
  const { activeKey, setFocusKey, registerDay, moveByKey } = useGridFocus(keys, toDayKey(date));

  function onKeyDown(event: KeyboardEvent<HTMLDivElement>, index: number, day: Date) {
    if (event.target !== event.currentTarget) return;
    if (moveByKey(event, index)) return;
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      onSelectDate(day);
    }
  }

  const rows = Array.from({ length: days.length / 7 }, (_, r) => days.slice(r * 7, r * 7 + 7));

  return (
    <div role="grid" aria-label={formatMonth(date)} className="month-view">
      <div role="row" className="month-view__row">
        {WEEKDAYS.map((name) => (
          <div key={name} role="columnheader" className="month-view__weekday">
            {name}
          </div>
        ))}
      </div>
      {rows.map((row) => (
        <div role="row" key={toDayKey(row[0])} className="month-view__row">
          {row.map((day) => {
            const key = toDayKey(day);
            const index = keys.indexOf(key);
            const isActive = key === activeKey;
            const inMonth = day.getMonth() === date.getMonth();
            const dayEvents = byDay.get(key) ?? [];
            const hiddenCount = dayEvents.length - CELL_EVENT_LIMIT;
            const classes = ["month-view__cell"];
            if (!inMonth) classes.push("month-view__cell--outside");
            if (isSameDay(day, today)) classes.push("month-view__cell--today");
            return (
              <div
                key={key}
                role="gridcell"
                aria-label={formatDate(day)}
                aria-selected={isSameDay(day, date)}
                tabIndex={isActive ? 0 : -1}
                className={classes.join(" ")}
                ref={registerDay(key)}
                onClick={() => {
                  setFocusKey(key);
                  onSelectDate(day);
                }}
                onKeyDown={(e) => onKeyDown(e, index, day)}
              >
                <span className="month-view__day-number" aria-hidden="true">
                  {day.getDate()}
                </span>
                <ul className="month-view__events">
                  {dayEvents.slice(0, CELL_EVENT_LIMIT).map((event) => {
                    const editor = lastEditors?.get(event.id);
                    return (
                      <li key={event.id} className="month-view__event">
                        <EventButton event={event} showTime tabIndex={isActive ? 0 : -1} onSelect={onSelectEvent} />
                        {editor && (
                          <span className="month-view__badge">
                            <EditorBadge name={editor} size="sm" />
                          </span>
                        )}
                      </li>
                    );
                  })}
                </ul>
                {hiddenCount > 0 && (
                  <button
                    type="button"
                    className="month-view__more"
                    tabIndex={isActive ? 0 : -1}
                    onClick={(e) => {
                      e.stopPropagation();
                      onOpenDay(day);
                    }}
                  >
                    +{hiddenCount} more
                  </button>
                )}
              </div>
            );
          })}
        </div>
      ))}
    </div>
  );
}

