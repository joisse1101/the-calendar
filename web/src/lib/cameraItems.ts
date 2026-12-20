import type { CameraItem } from "@calendar/shared";

export const SECONDS_PER_DAY = 24 * 60 * 60;

export type CameraFilter = "all" | "video" | "image";

/** The seconds since midnight of an item's "YYYY-MM-DDTHH:MM:SS" time. The time carries no zone, so it is never parsed as a Date. */
export function secondsOfDay(time: string): number {
  const [hours, minutes, seconds] = time.slice(11, 19).split(":").map(Number);
  return hours * 3600 + minutes * 60 + seconds;
}

/** "HH:MM:SS" of an item's time. */
export function clockOf(time: string): string {
  return time.slice(11, 19);
}

/** "HH:MM" of a moment, for the now line. */
export function clockOfDate(moment: Date): string {
  return `${String(moment.getHours()).padStart(2, "0")}:${String(moment.getMinutes()).padStart(2, "0")}`;
}

/** A length as "m:ss", or "h:mm:ss" from an hour on. */
export function formatLength(totalSeconds: number): string {
  const whole = Math.round(totalSeconds);
  const hours = Math.floor(whole / 3600);
  const minutes = Math.floor((whole % 3600) / 60);
  const seconds = String(whole % 60).padStart(2, "0");
  return hours > 0 ? `${hours}:${String(minutes).padStart(2, "0")}:${seconds}` : `${minutes}:${seconds}`;
}

/** Items in time order; at one time a video comes before an image, then by file name. */
export function sortItems(items: readonly CameraItem[]): CameraItem[] {
  return [...items].sort(
    (a, b) =>
      secondsOfDay(a.time) - secondsOfDay(b.time) ||
      Number(b.kind === "video") - Number(a.kind === "video") ||
      a.name.localeCompare(b.name),
  );
}

/** The item nearest to `seconds`; on an exact tie the earlier one, which comes first in a sorted list. */
export function nearestItem(sorted: readonly CameraItem[], seconds: number): CameraItem | undefined {
  let best: CameraItem | undefined;
  let bestDistance = Infinity;
  for (const item of sorted) {
    const distance = Math.abs(secondsOfDay(item.time) - seconds);
    if (distance < bestDistance) {
      best = item;
      bestDistance = distance;
    }
  }
  return best;
}

/** The same-origin path of an item's file, `/footage/<yyyy>/<mm>/<dd>/<file name>`. */
export function itemUrl(item: CameraItem): string {
  const [year, month, day] = item.time.slice(0, 10).split("-");
  return `/footage/${year}/${month}/${day}/${encodeURIComponent(item.name)}`;
}

/** "Video, 06:12:20, 0:42" or "Image, 06:12:04": the name of an item for a screen reader. */
export function describeItem(item: CameraItem): string {
  const length = item.kind === "video" && item.lengthSeconds !== null ? `, ${formatLength(item.lengthSeconds)}` : "";
  return `${item.kind === "video" ? "Video" : "Image"}, ${clockOf(item.time)}${length}`;
}

function countOf(count: number, noun: string): string {
  return `${count} ${noun}${count === 1 ? "" : "s"}`;
}

/** What a day holds, as its heading says: "6 videos, 7 images", "1 video" or "No footage". */
export function summariseItems(items: readonly CameraItem[]): string {
  const videos = items.filter((item) => item.kind === "video").length;
  const images = items.length - videos;
  const parts = [videos > 0 && countOf(videos, "video"), images > 0 && countOf(images, "image")].filter(Boolean);
  return parts.length > 0 ? parts.join(", ") : "No footage";
}

export function matchesFilter(item: CameraItem, filter: CameraFilter): boolean {
  return filter === "all" || item.kind === filter;
}

export interface HourGroup {
  /** "06:00" */
  label: string;
  items: CameraItem[];
}

/** Groups sorted items by the hour of their time, keeping the order. */
export function groupByHour(sorted: readonly CameraItem[]): HourGroup[] {
  const groups: HourGroup[] = [];
  for (const item of sorted) {
    const label = `${item.time.slice(11, 13)}:00`;
    const last = groups[groups.length - 1];
    if (last?.label === label) last.items.push(item);
    else groups.push({ label, items: [item] });
  }
  return groups;
}

/** A share of the day as a percentage with fixed decimals, so the same moment always gives the same text. */
export function dayPercent(seconds: number): string {
  return `${((seconds / SECONDS_PER_DAY) * 100).toFixed(3)}%`;
}
