import { categoryLabel, categoryStyle } from "./categories";
import "./EventChip.css";

export interface EventChipProps {
  title: string;
  /** A known category id, or any other string, which gets the Other style and its own text as label. */
  category: string;
  /** Shown before the title when given. */
  time?: string;
}

/** One line: category dot, time and title on the category's tint. The category is announced, not shown. */
export function EventChip({ title, category, time }: EventChipProps) {
  return (
    <span className={`event-chip event-chip--${categoryStyle(category)}`}>
      <span className="event-chip__dot" aria-hidden="true" />
      {time && (
        <>
          <span className="event-chip__time">{time}</span>{" "}
        </>
      )}
      <span className="event-chip__title">{title}</span>
      <span className="event-chip__category">, {categoryLabel(category)}</span>
    </span>
  );
}
