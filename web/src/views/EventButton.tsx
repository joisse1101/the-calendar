import type { CalendarEvent } from "@calendar/shared";
import { EventChip } from "../components";
import { formatEventTime } from "../lib/calendarDates";
import { peopleText } from "../lib/eventPeople";
import { useSessionNames } from "../session/SessionContext";
import "./EventButton.css";

export interface EventButtonProps {
  event: CalendarEvent;
  /** Where the chip is: the month and week grids, the day view row or the phone's day list. */
  place: "month" | "week" | "day" | "list";
  tabIndex?: number;
  onSelect: (event: CalendarEvent) => void;
}

interface ChipForm {
  time?: string;
  stacked: boolean;
}

function chipForm(event: CalendarEvent, place: EventButtonProps["place"], names: string): ChipForm {
  const time = formatEventTime(event);
  switch (place) {
    case "month":
      return event.allDay ? { stacked: false } : { time, stacked: true };
    case "week":
      return { time, stacked: true };
    case "day":
      // The row has the time and the names in columns of their own.
      return { stacked: false };
    case "list":
      return { time: `${time} · ${names}`, stacked: true };
  }
}

/** An event as a chip inside a button that selects it. */
export function EventButton({ event, place, tabIndex, onSelect }: EventButtonProps) {
  const names = peopleText(event.people, useSessionNames());
  return (
    <button
      type="button"
      className="event-button"
      aria-label={[event.title, formatEventTime(event), names].join(", ")}
      tabIndex={tabIndex}
      onClick={(e) => {
        e.stopPropagation();
        onSelect(event);
      }}
    >
      <EventChip title={event.title} people={event.people} {...chipForm(event, place, names)} />
    </button>
  );
}
