import type { CameraKind } from "@calendar/shared";

export interface CameraName {
  name: string;
  kind: CameraKind;
  /** Local date-time as the name says it: "YYYY-MM-DDTHH:MM:SS". */
  time: string;
}

const NAME_PATTERN = /^[^/\\]+_(\d{4})(\d{2})(\d{2})(\d{2})(\d{2})(\d{2})\.(mp4|jpg)$/;

const KIND_ORDER: Record<CameraKind, number> = { video: 0, image: 1 };

function isRealDateTime(year: number, month: number, day: number, hour: number, minute: number, second: number) {
  if (hour > 23 || minute > 59 || second > 59) return false;
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
}

/**
 * Reads a camera file name such as `cam_20261220065753.mp4`. `folderDate` is the day folder's
 * date, "YYYY-MM-DD". Returns null for a name that does not match, a date or time that does not
 * exist, or a stamp on another date than the folder's.
 */
export function parseCameraName(name: string, folderDate: string): CameraName | null {
  const match = NAME_PATTERN.exec(name);
  if (!match) return null;
  const [year, month, day, hour, minute, second] = match.slice(1, 7);
  const isReal = isRealDateTime(+year, +month, +day, +hour, +minute, +second);
  if (!isReal || `${year}-${month}-${day}` !== folderDate) return null;
  return {
    name,
    kind: match[7] === "mp4" ? "video" : "image",
    time: `${year}-${month}-${day}T${hour}:${minute}:${second}`,
  };
}

/** Orders items by time, then video before image, then file name. */
export function compareCameraItems(a: CameraName, b: CameraName): number {
  if (a.time !== b.time) return a.time < b.time ? -1 : 1;
  if (a.kind !== b.kind) return KIND_ORDER[a.kind] - KIND_ORDER[b.kind];
  if (a.name === b.name) return 0;
  return a.name < b.name ? -1 : 1;
}
