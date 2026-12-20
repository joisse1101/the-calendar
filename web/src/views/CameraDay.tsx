import { useCameraDay } from "../hooks/useCameraDay";
import { formatDate } from "../lib/calendarDates";
import { toDayKey } from "../lib/groupByDay";

export interface CameraDayProps {
  date: Date;
}

/** The camera's day. For now only its heading; the day is read already, for the timeline and viewer to come. */
export function CameraDay({ date }: CameraDayProps) {
  useCameraDay(toDayKey(date));
  const label = formatDate(date);
  return (
    <section aria-label={`Camera on ${label}`}>
      <h3>Camera on {label}</h3>
    </section>
  );
}
