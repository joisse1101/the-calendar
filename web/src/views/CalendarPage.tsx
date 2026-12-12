import type { CalendarEvent } from "@calendar/shared";
import { useContext, useEffect, useImperativeHandle, useMemo, useState, type ReactNode, type Ref } from "react";
import { Button, PageShell, ViewSelector, type View } from "../components";
import { ConnectionContext, ConnectionProvider, OFFLINE_WRITE_MESSAGE, useConnection } from "../hooks/useConnection";
import { useEvents } from "../hooks/useEvents";
import { useViewport } from "../hooks/useViewport";
import {
  addDays,
  addMonths,
  dayRange,
  formatDayTitle,
  formatMonth,
  formatWeekTitle,
  monthGridDays,
  weekDays,
} from "../lib/calendarDates";
import { DayView } from "./DayView";
import { MonthView } from "./MonthView";
import { PhoneCalendar } from "./PhoneCalendar";
import { SelectedDay } from "./SelectedDay";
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
  /** Event id -> last editor name, shown with each event. */
  lastEditors?: ReadonlyMap<number, string>;
  /** The "Editing as" control for the header. */
  editingAs?: ReactNode;
  /** The panel beside the calendar. */
  aside?: ReactNode;
  /** Takes the calendar's place while given. */
  board?: ReactNode;
  ref?: Ref<CalendarPageHandle>;
}

function visibleDays(view: View, date: Date): Date[] {
  if (view === "month") return monthGridDays(date);
  if (view === "week") return weekDays(date);
  return [date];
}

function periodTitle(view: View, date: Date): string {
  if (view === "month") return formatMonth(date);
  if (view === "week") return formatWeekTitle(date);
  return formatDayTitle(date);
}

function step(view: View, date: Date, direction: 1 | -1): Date {
  if (view === "month") return addMonths(date, direction);
  return addDays(date, direction * (view === "week" ? 7 : 1));
}

const NOOP = () => {};

/** The calendar page. It brings its own connection state unless an outer provider (the app) supplies one. */
export function CalendarPage(props: CalendarPageProps) {
  const outer = useContext(ConnectionContext);
  const page = <CalendarPageBody {...props} />;
  return outer ? page : <ConnectionProvider>{page}</ConnectionProvider>;
}

function CalendarPageBody({
  initialDate,
  initialView = "month",
  onViewChange,
  onAddEvent = NOOP,
  onSelectEvent = NOOP,
  lastEditors,
  editingAs,
  aside,
  board,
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
  const { events, status, error, hasLoaded, reload } = useEvents({ from, to });
  useImperativeHandle(ref, () => ({ reload }), [reload]);
  const { offline, writesDisabled, reportRead } = useConnection();

  // A read that failed with no answer means offline; any answer from the server means online.
  useEffect(() => {
    if (status === "success") reportRead(true);
    else if (status === "error") reportRead(!error?.isNetworkFailure);
  }, [status, error]);

  // The browser says the network is back: read again, and the read result clears the offline state.
  useEffect(() => {
    window.addEventListener("online", reload);
    return () => window.removeEventListener("online", reload);
  }, [reload]);

  const showViews = hasLoaded;
  // Shown at once, before the effect above has passed a failed read on to the connection.
  const showOffline = offline || (status === "error" && Boolean(error?.isNetworkFailure));
  const showError = status === "error" && !showOffline;

  const viewProps = { events, date, onSelectEvent };
  const isBoardShown = board !== undefined;
  const navigation = {
    onPrevious: () => setDate(step(view, date, -1)),
    onNext: () => setDate(step(view, date, 1)),
    onToday: () => setDate(new Date()),
  };

  function openDay(day: Date) {
    setDate(day);
    setView("day");
  }

  return (
    <PageShell
      title={isBoardShown ? "Changes" : periodTitle(view, date)}
      navigation={isBoardShown ? undefined : navigation}
      views={!isBoardShown && !isPhone && <ViewSelector value={view} onChange={setView} />}
      editingAs={editingAs}
      action={
        !isBoardShown &&
        !isPhone && (
          <Button variant="primary" className="calendar-page__nav" disabled={writesDisabled} onClick={() => onAddEvent(date)}>
            Add event
          </Button>
        )
      }
      aside={isBoardShown ? undefined : aside}
    >
      {board}
      {/* Hidden, not unmounted, so the view and date survive a visit to the board. */}
      <div className="calendar-page" hidden={isBoardShown}>
        {showViews && !isPhone && <SelectedDay date={date} events={events} />}
        {status === "loading" && !hasLoaded && !showOffline && (
          <p role="status" className="calendar-page__status">
            Loading events…
          </p>
        )}
        {showOffline && (
          <div role="alert" className="calendar-page__offline">
            <p className="calendar-page__error-message">
              {hasLoaded ? "You are offline. The events shown were loaded earlier." : "You are offline. Events could not be loaded."}{" "}
              {OFFLINE_WRITE_MESSAGE}
            </p>
            <Button className="calendar-page__nav" onClick={reload}>
              Retry
            </Button>
          </div>
        )}
        {showError && (
          <div role="alert" className="calendar-page__error">
            <p className="calendar-page__error-message">Could not load events: {error?.message}</p>
            <Button className="calendar-page__nav" onClick={reload}>
              Retry
            </Button>
          </div>
        )}
        {showViews && isPhone && <PhoneCalendar {...viewProps} onSelectDate={setDate} onAddEvent={onAddEvent} />}
        {showViews && !isPhone && view === "month" && (
          <MonthView {...viewProps} lastEditors={lastEditors} onSelectDate={setDate} onOpenDay={openDay} />
        )}
        {showViews && !isPhone && view === "week" && (
          <WeekView {...viewProps} lastEditors={lastEditors} onSelectDate={setDate} onAddEvent={onAddEvent} />
        )}
        {showViews && !isPhone && view === "day" && (
          <DayView {...viewProps} lastEditors={lastEditors} onAddEvent={onAddEvent} />
        )}
      </div>
    </PageShell>
  );
}
