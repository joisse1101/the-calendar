import type { KeyboardEvent } from "react";
import { formatDate, formatMonth, isSameDay, monthGridDays } from "../lib/calendarDates";
import { eventKey, groupByDay, toDayKey } from "../lib/groupByDay";
import { inLanes, monthRun, weekLanes } from "../lib/lanes";
import { CameraMark, withFootageName, type FootageDays } from "./CameraMark";
import { EventButton, EventGap } from "./EventButton";
import type { ViewProps } from "./types";
import { useGridFocus } from "./useGridFocus";
import "./MonthView.css";

const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
/** A cell shows this many rows; the events below them are behind its "+N more" button. */
const CELL_ROW_LIMIT = 3;

export type MonthViewProps = Omit<ViewProps, "onAddEvent"> & {
  /** Called by "+N more" to open a day in full. */
  onOpenDay: (date: Date) => void;
  /** The days with camera footage, which get a mark; absent while the feed is not on. */
  footageDays?: FootageDays;
};

export function MonthView({ events, date, onSelectDate, onSelectEvent, onOpenDay, footageDays }: MonthViewProps) {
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
      {rows.map((row) => {
        const segments = weekLanes(byDay, row[0]);
        return (
        <div role="row" key={toDayKey(row[0])} className="month-view__row">
          {row.map((day) => {
            const key = toDayKey(day);
            const index = keys.indexOf(key);
            const isActive = key === activeKey;
            const inMonth = day.getMonth() === date.getMonth();
            const column = row.indexOf(day);
            const rowsOfDay = inLanes(byDay.get(key) ?? [], segments);
            // Gaps count towards the rows of a cell, but not towards the events behind "+N more".
            const hiddenCount = rowsOfDay.slice(CELL_ROW_LIMIT).filter(Boolean).length;
            const hasFootage = footageDays?.has(key) ?? false;
            const classes = ["month-view__cell"];
            if (!inMonth) classes.push("month-view__cell--outside");
            if (isSameDay(day, today)) classes.push("month-view__cell--today");
            return (
              <div
                key={key}
                role="gridcell"
                aria-label={withFootageName(formatDate(day), hasFootage)}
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
                <span className="month-view__dayline" aria-hidden="true">
                  <span className="month-view__day-number">{day.getDate()}</span>
                  {hasFootage && <CameraMark />}
                </span>
                <ul className="month-view__events">
                  {rowsOfDay.slice(0, CELL_ROW_LIMIT).map((item, lane) =>
                    item ? (
                      <li key={eventKey(item.event)} className="month-view__event">
                        <EventButton
                          item={item}
                          place="month"
                          run={monthRun(item, column)}
                          tabIndex={isActive ? 0 : -1}
                          onSelect={onSelectEvent}
                        />
                      </li>
                    ) : (
                      <li key={`gap-${lane}`} aria-hidden="true" className="month-view__event">
                        <EventGap />
                      </li>
                    ),
                  )}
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
        );
      })}
    </div>
  );
}

