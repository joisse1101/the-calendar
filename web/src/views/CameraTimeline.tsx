import type { CameraItem } from "@calendar/shared";
import { useEffect, useState, type MouseEvent } from "react";
import { clockOf, clockOfDate, dayPercent, formatLength, nearestItem, secondsOfDay, SECONDS_PER_DAY } from "../lib/cameraItems";
import { isSameDay } from "../lib/calendarDates";
import "./CameraTimeline.css";

const HOURS_PER_DAY = 24;
/** A line is drawn at each hour; every third one is stronger. */
const MAJOR_EVERY = 3;
const NOW_REFRESH_MS = 60_000;
/** The labels of the axis, in hours: every third hour on a wide screen, every sixth on a phone. */
const WIDE_LABELS = [0, 3, 6, 9, 12, 15, 18, 21, 24];
const COMPACT_LABELS = [0, 6, 12, 18, 24];
/** Skeleton bars of the loading state, as shares of the day. */
const SKELETON_BARS = [14, 34, 52, 71];
const SKELETON_WIDTH = "4%";

/** The current time, read again about once a minute. */
function useNow(): Date {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), NOW_REFRESH_MS);
    return () => clearInterval(timer);
  }, []);
  return now;
}

function axisLabel(hour: number, isCompact: boolean): string {
  const text = String(hour).padStart(2, "0");
  return isCompact ? text : `${text}:00`;
}

function itemName(item: CameraItem): string {
  if (item.kind === "image") return `Image at ${clockOf(item.time)}`;
  const length = item.lengthSeconds === null ? "" : `, length ${formatLength(item.lengthSeconds)}`;
  return `Video at ${clockOf(item.time)}${length}`;
}

export interface CameraTimelineProps {
  /** The day's items in time order; none while loading or when nothing is readable. */
  items: readonly CameraItem[];
  /** The day shown, so the now line appears on today only. */
  date: Date;
  /** The file name of the picked item. */
  selectedName?: string;
  /** A phone's shorter strip and axis. */
  isCompact?: boolean;
  /** Draws placeholder bars in place of the items. */
  isLoading?: boolean;
  onPick: (item: CameraItem) => void;
}

/** The day from 00:00 to 24:00 with a bar for each video and a dot for each image. */
export function CameraTimeline({ items, date, selectedName, isCompact = false, isLoading = false, onPick }: CameraTimelineProps) {
  const now = useNow();
  const isToday = isSameDay(date, now);
  const labels = isCompact ? COMPACT_LABELS : WIDE_LABELS;

  function pickNearest(event: MouseEvent<HTMLDivElement>) {
    const { left, width } = event.currentTarget.getBoundingClientRect();
    if (width <= 0) return;
    const share = Math.min(1, Math.max(0, (event.clientX - left) / width));
    const item = nearestItem(items, share * SECONDS_PER_DAY);
    if (item) onPick(item);
  }

  return (
    <div className="camera-timeline">
      <div className="camera-timeline__axis" aria-hidden="true">
        {labels.map((hour) => {
          const place = hour === 0 ? "first" : hour === HOURS_PER_DAY ? "last" : "";
          return (
            <span key={hour} className={`camera-timeline__tick ${place}`} style={{ left: dayPercent(hour * 3600) }}>
              {axisLabel(hour, isCompact)}
            </span>
          );
        })}
      </div>
      {/* The bars and dots are buttons for the keyboard; a press anywhere else picks the nearest item. */}
      <div
        role="group"
        aria-label="Day timeline from 00:00 to 24:00. Press a spot to jump to the nearest item."
        className={isCompact ? "camera-timeline__track camera-timeline__track--compact" : "camera-timeline__track"}
        onClick={pickNearest}
      >
        {Array.from({ length: HOURS_PER_DAY - 1 }, (_, index) => index + 1).map((hour) => (
          <span
            key={hour}
            aria-hidden="true"
            className={hour % MAJOR_EVERY === 0 ? "camera-timeline__hour camera-timeline__hour--major" : "camera-timeline__hour"}
            style={{ left: dayPercent(hour * 3600) }}
          />
        ))}
        {isLoading &&
          SKELETON_BARS.map((start) => (
            <span key={start} aria-hidden="true" className="camera-timeline__skeleton" style={{ left: `${start}%`, width: SKELETON_WIDTH }} />
          ))}
        {items.map((item) => {
          const isSelected = item.name === selectedName;
          const left = dayPercent(secondsOfDay(item.time));
          const classes = [item.kind === "video" ? "camera-timeline__video" : "camera-timeline__image"];
          if (isSelected) classes.push("camera-timeline__item--selected");
          // A video of unknown length has width 0, so the minimum width in the stylesheet applies.
          const width = item.kind === "video" ? dayPercent(item.lengthSeconds ?? 0) : undefined;
          return (
            <button
              key={item.name}
              type="button"
              className={classes.join(" ")}
              style={{ left, width }}
              aria-label={itemName(item)}
              aria-current={isSelected ? "true" : undefined}
              onClick={(event) => {
                event.stopPropagation();
                onPick(item);
              }}
            />
          );
        })}
        {isToday && !isLoading && <span aria-hidden="true" data-testid="camera-now" className="camera-timeline__now" style={{ left: dayPercent(now.getHours() * 3600 + now.getMinutes() * 60) }} />}
      </div>
      <ul className="camera-timeline__legend">
        <li>
          <span aria-hidden="true" className="camera-timeline__key-video" />
          Video
        </li>
        <li>
          <span aria-hidden="true" className="camera-timeline__key-image" />
          Image
        </li>
        {isToday && !isLoading && (
          <li>
            <span aria-hidden="true" className="camera-timeline__key-now" />
            Now {clockOfDate(now)}
          </li>
        )}
        {!isCompact && items.length > 0 && <li className="camera-timeline__hint">Press a spot on the strip to jump to the nearest item.</li>}
      </ul>
    </div>
  );
}
