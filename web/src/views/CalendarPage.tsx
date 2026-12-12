import type { CalendarEvent } from "@calendar/shared";
import { useEffect, useImperativeHandle, useMemo, useState, type Ref } from "react";
import { Button, ViewSelector, type View } from "../components";
import { useEvents } from "../hooks/useEvents";
import { useViewport } from "../hooks/useViewport";
import { addDays, addMonths, dayRange, formatDate, formatMonth, monthGridDays, weekDays } from "../lib/calendarDates";
import { DayView } from "./DayView";
import { MonthView } from "./MonthView";
import { PhoneCalendar } from "./PhoneCalendar";
import { WeekView } from "./WeekView";
import "./CalendarPage.css";

export interface CalendarPageHandle {
  /** Fetches the visible range again. */
  reload: () => void;
}

export interface CalendarPageProps {
  /** The date shown first; defaults to today. */
  initialDate?: Date;
  initialView?: View;
  /** Called on mount and whenever the shown date or view changes. */
  onViewChange?: (date: Date, view: View) => void;
  onAddEvent?: (date: Date) => void;
  onSelectEvent?: (event: CalendarEvent) => void;
  /** Event id -> last editor name, shown as a badge in month cells. */
  lastEditors?: ReadonlyMap<number, string>;
  ref?: Ref<CalendarPageHandle>;
}

function visibleDays(view: View, date: Date): Date[] {
  if (view === "month") return monthGridDays(date);
  if (view === "week") return weekDays(date);
  return [date];
}

function periodLabel(view: View, date: Date): string {
  if (view === "month") return formatMonth(date);
  if (view === "week") {
    const days = weekDays(date);
    return `Week of ${formatDate(days[0])}`;
  }
  return formatDate(date);
}

function step(view: View, date: Date, direction: 1 | -1): Date {
  if (view === "month") return addMonths(date, direction);
  return addDays(date, direction * (view === "week" ? 7 : 1));
}

const NOOP = () => {};

export function CalendarPage({
  initialDate,
  initialView = "month",
  onViewChange,
  onAddEvent = NOOP,
  onSelectEvent = NOOP,
  lastEditors,
  ref,
}: CalendarPageProps) {
  const [chosenView, setView] = useState<View>(initialView);
  // Phone shows a week strip, so it reads the same week range the week view reads.
  const isPhone = useViewport() === "phone";
  const view: View = isPhone ? "week" : chosenView;
  const [date, setDate] = useState<Date>(() => initialDate ?? new Date());

  useEffect(() => {
    onViewChange?.(date, chosenView);
  }, [date.getFullYear(), date.getMonth(), date.getDate(), chosenView]);

  const days = visibleDays(view, date);
  const { from, to } = useMemo(
    () => dayRange(days[0], days[days.length - 1]),
    [view, date.getFullYear(), date.getMonth(), date.getDate()],
  );
  const { events, status, error, reload } = useEvents({ from, to });
  useImperativeHandle(ref, () => ({ reload }), [reload]);

  const period = view === "month" ? "month" : view === "week" ? "week" : "day";
  const viewProps = { events, date, onSelectEvent };

  return (
    <div className="calendar-page">
      <div className="calendar-page__toolbar">
        {!isPhone && <ViewSelector value={view} onChange={setView} />}
        <Button className="calendar-page__nav" onClick={() => setDate(step(view, date, -1))}>
          Previous {period}
        </Button>
        <Button className="calendar-page__nav" onClick={() => setDate(new Date())}>
          Today
        </Button>
        <Button className="calendar-page__nav" onClick={() => setDate(step(view, date, 1))}>
          Next {period}
        </Button>
        <h2 className="calendar-page__period">{periodLabel(view, date)}</h2>
        <Button className="calendar-page__nav" onClick={() => onAddEvent(date)}>
          New event
        </Button>
      </div>
      {status === "loading" && (
        <p role="status" className="calendar-page__status">
          Loading events…
        </p>
      )}
      {status === "error" && (
        <div role="alert" className="calendar-page__error">
          <p className="calendar-page__error-message">Could not load events: {error?.message}</p>
          <Button className="calendar-page__nav" onClick={reload}>
            Retry
          </Button>
        </div>
      )}
      {status === "success" && isPhone && <PhoneCalendar {...viewProps} onSelectDate={setDate} onAddEvent={onAddEvent} />}
      {status === "success" && !isPhone && view === "month" && (
        <MonthView {...viewProps} lastEditors={lastEditors} onSelectDate={setDate} />
      )}
      {status === "success" && !isPhone && view === "week" && (
        <WeekView {...viewProps} onSelectDate={setDate} onAddEvent={onAddEvent} />
      )}
      {status === "success" && !isPhone && view === "day" && <DayView {...viewProps} onAddEvent={onAddEvent} />}
    </div>
  );
}
