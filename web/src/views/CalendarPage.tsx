import type { CalendarEvent } from "@calendar/shared";
import { useContext, useEffect, useImperativeHandle, useMemo, useState, type ReactNode, type Ref } from "react";
import { Button, PageShell, PeoplePicker, ViewSelector, type SelectorOption, type View } from "../components";
import { ConnectionContext, ConnectionProvider, useConnection } from "../hooks/useConnection";
import { useEvents } from "../hooks/useEvents";
import { usePeopleFilter } from "../hooks/usePeopleFilter";
import { useUnknownNames } from "../hooks/useUnknownNames";
import { useViewport } from "../hooks/useViewport";
import {
  addDays,
  addMonths,
  dayRange,
  formatDayTitle,
  formatMonth,
  formatWeekSpan,
  formatWeekTitle,
  monthGridDays,
  weekDays,
} from "../lib/calendarDates";
import { isShownFor } from "../lib/eventPeople";
import { useSessionNames } from "../session/SessionContext";
import { DayView } from "./DayView";
import { MonthView } from "./MonthView";
import { PeopleFilterButton } from "./PeopleFilterButton";
import { PhoneCalendar } from "./PhoneCalendar";
import { SelectedDay } from "./SelectedDay";
import { WeekView } from "./WeekView";
import "./CalendarPage.css";

export interface CalendarPageHandle {
  /** Fetches the visible range again. */
  reload: () => void;
  /** Like `reload`, but first forgets the other ranges read, for use after a write. */
  invalidate: () => void;
}

export interface CalendarPageProps {
  /** The date shown first; defaults to today. */
  initialDate?: Date;
  initialView?: View;
  /** Called on mount and whenever the shown date or view changes. */
  onViewChange?: (date: Date, view: View) => void;
  onAddEvent?: (date: Date) => void;
  onSelectEvent?: (event: CalendarEvent) => void;
  /** Event id -> last editor name, shown in the day view. */
  lastEditors?: ReadonlyMap<number, string>;
  /** Called with the ids of the shown range's events whenever they change. */
  onShownEventsChange?: (ids: readonly number[]) => void;
  /** The device's name indicator for the header. */
  account?: ReactNode;
  /** The panel beside the calendar. */
  aside?: ReactNode;
  /** The change list; while given it takes the calendar's place (the phone's Changes tab). */
  changes?: ReactNode;
  /** True when the change log could not be read because the server cannot be reached. */
  isLogUnreachable?: boolean;
  /** Called when the events are read again after the server could not be reached. */
  onReadRecovered?: () => void;
  ref?: Ref<CalendarPageHandle>;
}

function visibleDays(view: View, date: Date): Date[] {
  if (view === "month") return monthGridDays(date);
  if (view === "week") return weekDays(date);
  return [date];
}

function periodTitle(view: View, date: Date, isPhone: boolean): string {
  if (view === "month") return formatMonth(date);
  // A phone header has no room for the year of a week.
  if (view === "week") return isPhone ? formatWeekSpan(date) : formatWeekTitle(date);
  return formatDayTitle(date);
}

function step(view: View, date: Date, direction: 1 | -1): Date {
  if (view === "month") return addMonths(date, direction);
  return addDays(date, direction * (view === "week" ? 7 : 1));
}

const PHONE_VIEWS: ReadonlyArray<SelectorOption<View>> = [
  { value: "month", label: "Month" },
  { value: "week", label: "Week" },
];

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
  onShownEventsChange,
  account,
  aside,
  changes,
  isLogUnreachable = false,
  onReadRecovered,
  ref,
}: CalendarPageProps) {
  const [chosenView, setView] = useState<View>(initialView);
  const isPhone = useViewport() === "phone";
  // A phone has no day view; it shows the month, and the chosen view is kept for wider screens.
  const view: View = isPhone && chosenView === "day" ? "month" : chosenView;
  const [date, setDate] = useState<Date>(() => initialDate ?? new Date());

  useEffect(() => {
    onViewChange?.(date, chosenView);
  }, [date.getFullYear(), date.getMonth(), date.getDate(), chosenView]);

  const days = visibleDays(view, date);
  const { from, to } = useMemo(
    () => dayRange(days[0], days[days.length - 1]),
    [view, date.getFullYear(), date.getMonth(), date.getDate()],
  );
  const { events, status, error, hasLoaded, hasEverLoaded, reload, invalidate } = useEvents({ from, to });
  useImperativeHandle(ref, () => ({ reload, invalidate }), [reload, invalidate]);
  useUnknownNames(events);
  useEffect(() => {
    onShownEventsChange?.(events.map((event) => event.id));
  }, [events, onShownEventsChange]);
  const { offline, reportRead } = useConnection();

  // A read that failed with no answer means offline; any answer from the server means online.
  useEffect(() => {
    if (status === "success") {
      if (offline || isLogUnreachable) onReadRecovered?.();
      reportRead(true);
    } else if (status === "error") reportRead(!error?.isNetworkFailure);
  }, [status, error]);

  // The browser says the network is back: read again, and the read result clears the offline state.
  useEffect(() => {
    window.addEventListener("online", reload);
    return () => window.removeEventListener("online", reload);
  }, [reload]);

  // Shown at once, before the effect above has passed a failed read on to the connection.
  const showOffline = offline || isLogUnreachable || (status === "error" && Boolean(error?.isNetworkFailure));
  // Once anything has loaded, or offline, the view and its add control stay, even for an unread range.
  const showViews = hasEverLoaded || showOffline;
  // Nothing may then be said about what the range holds.
  const isUnread = !hasLoaded;
  const showError = status === "error" && !error?.isNetworkFailure;

  // Only what is shown is filtered; the id check and the editor lookup above keep every event.
  const [filter, setFilter] = usePeopleFilter();
  const shownEvents = events.filter((event) => isShownFor(event.people, filter));
  // Without a session there are no names to choose from.
  const canFilter = useSessionNames().length > 0;

  const viewProps = { events: shownEvents, date, onSelectEvent };
  const isChangesShown = changes !== undefined;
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
      title={isChangesShown ? "Recent changes" : periodTitle(view, date, isPhone)}
      navigation={isChangesShown ? undefined : navigation}
      views={!isChangesShown && !isPhone && <ViewSelector value={view} onChange={setView} />}
      account={account}
      action={
        !isChangesShown &&
        !isPhone && (
          <Button variant="primary" className="calendar-page__nav" onClick={() => onAddEvent(date)}>
            Add event
          </Button>
        )
      }
      aside={isChangesShown ? undefined : aside}
      offline={showOffline ? { onRetry: reload } : undefined}
    >
      {isPhone && !isChangesShown && (
        <div className="calendar-page__tools">
          <ViewSelector options={PHONE_VIEWS} value={view} onChange={setView} />
          {canFilter && <PeopleFilterButton value={filter} onChange={setFilter} />}
        </div>
      )}
      {changes}
      {/* Hidden, not unmounted, so the view and date survive a visit to the Changes tab. */}
      <div className="calendar-page" hidden={isChangesShown}>
        {canFilter && !isPhone && <PeoplePicker label="Showing" value={filter} onChange={setFilter} />}
        {showViews && !isPhone && <SelectedDay date={date} events={shownEvents} isUnread={isUnread} />}
        {status === "loading" && !hasEverLoaded && !showOffline && (
          <p role="status" className="calendar-page__status">
            Loading events…
          </p>
        )}
        {showError && (
          <div role="alert" className="calendar-page__error">
            <p className="calendar-page__error-message">Could not load events: {error?.message}</p>
            <Button className="calendar-page__nav" onClick={reload}>
              Retry
            </Button>
          </div>
        )}
        {showViews && isPhone && (
          <PhoneCalendar
            {...viewProps}
            view={view === "week" ? "week" : "month"}
            isUnread={isUnread}
            onSelectDate={setDate}
            onAddEvent={onAddEvent}
          />
        )}
        {showViews && !isPhone && view === "month" && (
          <MonthView {...viewProps} onSelectDate={setDate} onOpenDay={openDay} />
        )}
        {showViews && !isPhone && view === "week" && (
          <WeekView {...viewProps} isUnread={isUnread} onSelectDate={setDate} onAddEvent={onAddEvent} />
        )}
        {showViews && !isPhone && view === "day" && (
          <DayView {...viewProps} isUnread={isUnread} lastEditors={lastEditors} onAddEvent={onAddEvent} />
        )}
        {/* A later load: laid over the top edge so nothing moves, and last so it paints over the view. */}
        {status === "loading" && !hasLoaded && hasEverLoaded && (
          <div role="status" className="calendar-page__loading">
            <span className="calendar-page__loading-text">Loading events…</span>
          </div>
        )}
      </div>
    </PageShell>
  );
}
