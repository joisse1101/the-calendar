import { CATEGORIES } from "./categories";
import "./EventChip.css";

export interface EventChipProps {
  title: string;
  /** A known category id, or any other string, which gets a neutral style and its own text as label. */
  category: string;
}

export function EventChip({ title, category }: EventChipProps) {
  const known = CATEGORIES.find((c) => c.id === category);
  return (
    <span className={`event-chip event-chip--${known ? known.id : "other"}`}>
      <span className="event-chip__title">{title}</span>
      <span className="event-chip__category">{known ? known.label : category}</span>
    </span>
  );
}
