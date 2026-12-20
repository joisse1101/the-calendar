import type { CalendarEvent } from "@calendar/shared";
import { useContext, useEffect, useImperativeHandle, useMemo, useState, type ReactNode, type Ref } from "react";
import { Button, PageShell, PeoplePicker, ViewSelector, type SelectorOption, type View } from "../components";
import { ConnectionContext, ConnectionProvider, useConnection } from "../hooks/useConnection";
import { useCameraDays } from "../hooks/useCameraDays";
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
  formatShortDayTitle,
  formatWeekSpan,
  formatWeekTitle,
  monthGridDays,
  weekDays,
} from "../lib/calendarDates";
import { isShownFor } from "../lib/eventPeople";
import { toDayKey } from "../lib/groupByDay";
import { useSessionNames } from "../session/SessionContext";
import { CameraDay } from "./CameraDay";
import { CameraKeyLine } from "./CameraMark";
import { CameraSwitch, type DayMode } from "./CameraSwitch";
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
  /** The profile control for the header. */
  account?: ReactNode;
  /** The panel beside the calendar. */
  aside?: ReactNode;
  /** The change list; while given it takes the calendar's place (the phone's Changes tab). */
  changes?: ReactNode;
  /** The Settings screen; while given it takes the calendar's place, under the title "Settings". */
  settings?: ReactNode;
  /** Called when the phone's camera screen opens or closes; it covers the tab bar, so the app hides it. */
  onCameraScreenChange?: (isOpen: boolean) => void;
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
  account,
  aside,
  changes,
  settings,
  isLogUnreachable = false,
  onReadRecovered,
  onCameraScreenChange,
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
  // After useEvents, so the events are read first.
  const camera = useCameraDays(toDayKey(days[0]), toDayKey(days[days.length - 1]));
  // Which side of the Events | Camera switch is chosen; the date is shared, so the day arrows move both.
  const [dayMode, setDayMode] = useState<DayMode>("events");
  const hasCamera = camera.feed === "on";
  const isCameraChosen = hasCamera && dayMode === "camera";
  const footageDays = hasCamera ? camera.days : undefined;
  // The offline banner's Retry reads the camera day again as well as the events.
  const [cameraReloads, setCameraReloads] = useState(0);
  function retryOffline() {
    reload();
    setCameraReloads((count) => count + 1);
  }
  useImperativeHandle(ref, () => ({ reload, invalidate }), [reload, invalidate]);
  useUnknownNames(events);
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

  const cameraSwitch = <CameraSwitch mode={isCameraChosen ? "camera" : "events"} onChange={setDayMode} />;
  const peoplePicker = canFilter && !isPhone && <PeoplePicker label="Showing" value={filter} onChange={setFilter} />;
  const viewProps = { events: shownEvents, date, onSelectEvent };
  // The Changes tab and the Settings screen each replace the calendar and its controls.
  const isChangesShown = changes !== undefined || settings !== undefined;
  // On a phone Camera opens a screen of its own over the calendar, with a back arrow to it.
  const isCameraScreen = isPhone && isCameraChosen && !isChangesShown;
  useEffect(() => {
    onCameraScreenChange?.(isCameraScreen);
  }, [isCameraScreen]);
  const navigation = {
    onPrevious: () => setDate(step(isCameraScreen ? "day" : view, date, -1)),
    onNext: () => setDate(step(isCameraScreen ? "day" : view, date, 1)),
    onToday: () => setDate(new Date()),
    unit: isCameraScreen ? "day" : undefined,
  };
  const isCameraDayShown = !isPhone && view === "day" && isCameraChosen;
  const hasKeyLine = !isPhone && hasCamera && view !== "day";

  function openDay(day: Date) {
    setDate(day);
    setView("day");
  }

  return (
    <PageShell
      title={settings !== undefined ? "Settings" : changes !== undefined ? "Recent changes" : isCameraScreen ? formatShortDayTitle(date) : periodTitle(view, date, isPhone)}
      back={isCameraScreen ? { label: "Back to the calendar", onBack: () => setDayMode("events") } : undefined}
      navigation={isChangesShown ? undefined : navigation}
      views={!isChangesShown && !isPhone && <ViewSelector value={view} onChange={setView} />}
      account={account}
      action={
        !isChangesShown &&
        !isPhone && (
          <Button
            variant="primary"
            className={isCameraChosen && view === "day" ? "calendar-page__nav calendar-page__nav--kept" : "calendar-page__nav"}
            onClick={() => onAddEvent(date)}
          >
            Add event
          </Button>
        )
      }
      aside={isChangesShown ? undefined : aside}
      offline={showOffline ? { onRetry: retryOffline } : undefined}
    >
      {isPhone && !isChangesShown && !isCameraScreen && (
        <div className="calendar-page__tools">
          <ViewSelector options={PHONE_VIEWS} value={view} onChange={setView} />
          {canFilter && <PeopleFilterButton value={filter} onChange={setFilter} />}
        </div>
      )}
      {changes}
      {settings}
      {/* Hidden, not unmounted, so the view and date survive a visit to the Changes tab. */}
      <div className="calendar-page" hidden={isChangesShown}>
        {hasCamera && !isPhone && view === "day" ? (
          <div className="calendar-page__top">
            {peoplePicker}
            {cameraSwitch}
          </div>
        ) : (
          peoplePicker
        )}
        {showViews && !isPhone && !isCameraDayShown && (
          <SelectedDay date={date} events={shownEvents} isUnread={isUnread} hasFootage={footageDays?.has(toDayKey(date))} />
        )}
        {showViews && hasKeyLine && <CameraKeyLine />}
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
        {showViews && isCameraScreen && (
          <div className="calendar-page__camera-screen">
            <CameraDay
              date={date}
              reloadToken={cameraReloads}
              lead={(summary) => <SelectedDay date={date} events={shownEvents} summary={summary} modeSwitch={cameraSwitch} />}
            />
          </div>
        )}
        {showViews && isPhone && !isCameraScreen && (
          <PhoneCalendar
            {...viewProps}
            view={view === "week" ? "week" : "month"}
            isUnread={isUnread}
            modeSwitch={hasCamera ? cameraSwitch : undefined}
            footageDays={footageDays}
            onSelectDate={setDate}
            onAddEvent={onAddEvent}
          />
        )}
        {showViews && !isPhone && view === "month" && (
          <MonthView {...viewProps} footageDays={footageDays} onSelectDate={setDate} onOpenDay={openDay} />
        )}
        {showViews && !isPhone && view === "week" && (
          <WeekView {...viewProps} isUnread={isUnread} footageDays={footageDays} onSelectDate={setDate} onAddEvent={onAddEvent} />
        )}
        {showViews && isCameraDayShown && (
          <CameraDay
            date={date}
            reloadToken={cameraReloads}
            lead={(summary) => <SelectedDay date={date} events={shownEvents} summary={summary} />}
          />
        )}
        {showViews && !isPhone && view === "day" && !isCameraChosen && (
          <DayView {...viewProps} isUnread={isUnread} onAddEvent={onAddEvent} />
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
