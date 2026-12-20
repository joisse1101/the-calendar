import type { CameraItem } from "@calendar/shared";

/** The day the camera tests show. */
export const CAMERA_DAY = new Date(2030, 2, 4);
export const CAMERA_DAY_KEY = "2030-03-04";

export function video(time: string, lengthSeconds: number | null = 30): CameraItem {
  const stamp = time.replaceAll(":", "");
  return { name: `cam_20300304${stamp}.mp4`, kind: "video", time: `2030-03-04T${time}`, lengthSeconds };
}

export function image(time: string): CameraItem {
  const stamp = time.replaceAll(":", "");
  return { name: `cam_20300304${stamp}.jpg`, kind: "image", time: `2030-03-04T${time}`, lengthSeconds: null };
}

/** A video of 90 seconds at 06:57:53, images in several hours and a video of unknown length. */
export const LONG_VIDEO = video("06:57:53", 90);
export const EARLY_IMAGE = image("06:12:04");
export const NOON_IMAGE = image("12:00:00");
export const MORNING_IMAGE = image("08:00:00");
export const UNKNOWN_VIDEO = video("08:15:30", null);
export const DAY_ITEMS: CameraItem[] = [LONG_VIDEO, MORNING_IMAGE, EARLY_IMAGE, UNKNOWN_VIDEO, NOON_IMAGE];
