import { CameraIcon } from "../components/icons";
import "./CameraMark.css";

/** The words that end a date button's name when the day has camera footage. */
export const CAMERA_FOOTAGE_SUFFIX = ", camera footage";

/** The days (YYYY-MM-DD) with footage; absent when the camera feed is not known to be on. */
export type FootageDays = ReadonlySet<string> | undefined;

/** Names the date button of a day that has footage, and leaves any other name as it is. */
export function withFootageName(name: string, hasFootage: boolean): string {
  return hasFootage ? `${name}${CAMERA_FOOTAGE_SUFFIX}` : name;
}

/** The small camera icon beside a day with footage. It is decoration: the date button's name says it. */
export function CameraMark() {
  return (
    <span className="camera-mark">
      <CameraIcon />
    </span>
  );
}

/** Explains the mark. Shown only where marks can appear, which is while the camera feed is on. */
export function CameraKeyLine({ isPhone = false }: { isPhone?: boolean }) {
  return (
    <p className="camera-key-line">
      <CameraMark />
      <span>
        A day with this mark has camera footage.
        {!isPhone && " Pick the day, open the Day view and choose Camera."}
      </span>
    </p>
  );
}
