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
      <EventChip title={event.title} category={event.category} time={showTime ? formatEventTime(event) : undefined} />
    </button>
  );
}
