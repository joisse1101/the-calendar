import "./EventChip.css";

export interface EventChipProps {
  title: string;
  /** Shown before the title when given. */
  time?: string;
}

/** One line: dot, time and title on a tint of the accent colour. */
export function EventChip({ title, time }: EventChipProps) {
  return (
    <span className="event-chip">
      <span className="event-chip__dot" aria-hidden="true" />
      {time && (
        <>
          <span className="event-chip__time">{time}</span>{" "}
        </>
      )}
      <span className="event-chip__title">{title}</span>
    </span>
  );
}
