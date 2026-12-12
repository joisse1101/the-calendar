import type { CalendarEvent } from "@calendar/shared";

/** Props shared by the month, week and day views. */
export interface ViewProps {
  events: readonly CalendarEvent[];
  /** The chosen date; the view shows the month, week or day that contains it. */
  date: Date;
  onSelectDate: (date: Date) => void;
  onSelectEvent: (event: CalendarEvent) => void;
  onAddEvent: (date: Date) => void;
}
