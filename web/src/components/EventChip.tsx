import { categoryLabel, type CategoryId } from "./categories";
import "./EventChip.css";

export interface EventChipProps {
  title: string;
  category: CategoryId;
}

export function EventChip({ title, category }: EventChipProps) {
  return (
    <span className={`event-chip event-chip--${category}`}>
      <span className="event-chip__title">{title}</span>
      <span className="event-chip__category">{categoryLabel(category)}</span>
    </span>
  );
}
