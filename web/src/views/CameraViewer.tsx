import type { CameraItem } from "@calendar/shared";
import { useState, type Ref } from "react";
import { Button } from "../components";
import { ChevronLeftIcon, ChevronRightIcon } from "../components/icons";
import { clockOf, describeItem, formatLength, itemUrl } from "../lib/cameraItems";
import "./CameraViewer.css";

export const FIRST_ITEM_MESSAGE = "That is the first item of the day";
export const LAST_ITEM_MESSAGE = "That is the last item of the day";

export interface CameraViewerProps {
  /** The picked item; none shows the placeholder. */
  item?: CameraItem;
  /** The picked item's place among all the day's items, from 1. */
  position?: number;
  /** How many items the day holds. */
  total: number;
  /** A phone has no arrow keys, so the hint for them is left out. */
  isPhone?: boolean;
  onPrevious: () => void;
  onNext: () => void;
  previousRef: Ref<HTMLButtonElement>;
  nextRef: Ref<HTMLButtonElement>;
  videoRef: Ref<HTMLVideoElement>;
}

/** The picked video or image, its time and file name, and Previous and Next through the day. */
export function CameraViewer({ item, position, total, isPhone = false, onPrevious, onNext, previousRef, nextRef, videoRef }: CameraViewerProps) {
  // The name of the file that failed to load, so the next item starts clean without an effect.
  const [failedName, setFailedName] = useState<string>();
  const hasFailed = item !== undefined && failedName === item.name;
  const isFirst = position === 1;
  const isLast = position === total;
  const url = item ? itemUrl(item) : undefined;

  return (
    <section aria-label="Viewer" className="camera-card camera-viewer">
      {item && url && hasFailed ? (
        <div role="alert" className="camera-viewer__stage camera-viewer__stage--failed">
          <p>
            <strong>Can't play this file</strong>
          </p>
          <p className="camera-viewer__file">{item.name}</p>
          <a className="button" href={url} download>
            Download file
          </a>
        </div>
      ) : item && url && item.kind === "video" ? (
        <div className="camera-viewer__stage">
          <video key={item.name} ref={videoRef} src={url} controls preload="metadata" className="camera-viewer__media" onError={() => setFailedName(item.name)} />
        </div>
      ) : item && url ? (
        <div className="camera-viewer__stage">
          <img key={item.name} src={url} alt={describeItem(item)} className="camera-viewer__media" onError={() => setFailedName(item.name)} />
        </div>
      ) : (
        <div className="camera-viewer__stage camera-viewer__stage--blank">
          <p>Pick a time on the timeline</p>
        </div>
      )}
      <div className="camera-viewer__meta">
        <div>
          <p className="camera-viewer__kind">{item ? (item.kind === "video" ? "Video" : "Image") : "Nothing picked"}</p>
          <p className="camera-viewer__time">{item ? clockOf(item.time) : "--:--:--"}</p>
          <p className="camera-viewer__file">{item ? item.name : "File name shows here"}</p>
          {item?.kind === "video" && item.lengthSeconds !== null && <p className="camera-viewer__note">Length {formatLength(item.lengthSeconds)}</p>}
        </div>
        <div className="camera-viewer__steps">
          <Button aria-label="Previous item" ref={previousRef} disabled={!item || isFirst} onClick={onPrevious}>
            <ChevronLeftIcon /> Previous
          </Button>
          <Button aria-label="Next item" ref={nextRef} disabled={!item || isLast} onClick={onNext}>
            Next <ChevronRightIcon />
          </Button>
        </div>
        <p role="status" className="camera-viewer__status">
          {isFirst && <span className="camera-viewer__limit">{FIRST_ITEM_MESSAGE}</span>}
          {isLast && <span className="camera-viewer__limit">{LAST_ITEM_MESSAGE}</span>}
        </p>
        <p className="camera-viewer__note">
          Item {position ?? "-"} of {total}.{!isPhone && " Left and Right arrow keys step too."}
        </p>
        {item && url && (
          <a className="camera-viewer__download" href={url} download>
            Download {item.kind}
          </a>
        )}
      </div>
    </section>
  );
}
