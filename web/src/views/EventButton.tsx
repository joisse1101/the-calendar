import type { CalendarEvent } from "@calendar/shared";
import { EventChip } from "../components";
import { formatEventTime } from "../lib/calendarDates";
import "./EventButton.css";

export interface EventButtonProps {
  event: CalendarEvent;
  showTime?: boolean;
  tabIndex?: number;
  onSelect: (event: CalendarEvent) => void;
}

/** An event as a chip inside a button that selects it. */
export function EventButton({ event, showTime = false, tabIndex, onSelect }: EventButtonProps) {
  return (
    <button
      type="button"
      className="event-button"
      tabIndex={tabIndex}
      onClick={(e) => {
        e.stopPropagation();
        onSelect(event);
      }}
    >
      {showTime && <span className="event-button__time">{formatEventTime(event)}</span>}
      <EventChip title={event.title} category={event.category} />
    </button>
  );
}
