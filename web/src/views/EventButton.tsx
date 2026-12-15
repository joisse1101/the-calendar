import type { CalendarEvent } from "@calendar/shared";
import type { CSSProperties } from "react";
import { EventChip } from "../components";
import { formatEventTime, formatTimeText, formatWeekChipTime } from "../lib/calendarDates";
import { peopleText } from "../lib/eventPeople";
import type { DayItem } from "../lib/groupByDay";
import type { ChipRun } from "../lib/lanes";
import { useSessionNames } from "../session/SessionContext";
import "./EventButton.css";

export interface EventButtonProps {
  item: DayItem;
  /** Where the chip is: the month and week grids, the day view row or the phone's day list. */
  place: "month" | "week" | "day" | "list";
  /** How the chip joins the days beside it, in the month and week grids. */
  run?: ChipRun;
  tabIndex?: number;
  onSelect: (event: CalendarEvent) => void;
}

interface ChipForm {
  time?: string;
  stacked?: boolean;
  isBlank?: boolean;
}

function chipForm({ item, place, run }: EventButtonProps, names: string): ChipForm {
  switch (place) {
    case "month":
      if (run?.isCovered) return { isBlank: true };
      return item.event.allDay ? {} : { time: formatEventTime(item.event), stacked: true };
    case "week":
      return { time: formatWeekChipTime(item), stacked: true };
    case "day":
      // The row has the time and the names in columns of their own.
      return {};
    case "list":
      return { time: `${formatTimeText(item)} · ${names}`, stacked: true };
  }
}

function buttonClasses(run: ChipRun | undefined): string {
  const classes = ["event-button"];
  if (run && run.span > 1) classes.push("event-button--run");
  if (run?.fromPrevious) classes.push("event-button--from-previous");
  if (run?.toNext) classes.push("event-button--to-next");
  return classes.join(" ");
}

/** An event as a chip inside a button that selects it. */
export function EventButton(props: EventButtonProps) {
  const { item, run, tabIndex, onSelect } = props;
  const { event } = item;
  const names = peopleText(event.people, useSessionNames());
  const isRepeating = event.repeat !== null;
  const style = run && run.span > 1 ? ({ "--run-days": run.span } as CSSProperties) : undefined;
  return (
    <button
      type="button"
      className={buttonClasses(run)}
      style={style}
      aria-label={[event.title, formatTimeText(item), names, ...(isRepeating ? ["repeats"] : [])].join(", ")}
      // A covered day lies under the run's bar, which is the one tab stop for it.
      tabIndex={run?.isCovered ? -1 : tabIndex}
      onClick={(e) => {
        e.stopPropagation();
        onSelect(event);
      }}
    >
      <EventChip title={event.title} people={event.people} repeats={isRepeating} {...chipForm(props, names)} />
    </button>
  );
}

/**
 * Holds a lane open with the height of a chip. In the week view a title wraps, so the gap is an
 * unseen copy of the lane's chip.
 */
export function EventGap({ item }: { item?: DayItem }) {
  return (
    <span aria-hidden="true" className="event-button event-button--gap">
      {item ? (
        <EventChip
          title={item.event.title}
          people={item.event.people}
          time={formatWeekChipTime(item)}
          repeats={item.event.repeat !== null}
          stacked
        />
      ) : (
        <EventChip title="" people={[]} isBlank />
      )}
    </span>
  );
}
