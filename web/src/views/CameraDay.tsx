import { useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { Button } from "../components";
import { useCameraDay } from "../hooks/useCameraDay";
import { useConnection } from "../hooks/useConnection";
import { useViewport } from "../hooks/useViewport";
import { formatDate } from "../lib/calendarDates";
import { sortItems, summariseItems, type CameraFilter } from "../lib/cameraItems";
import { toDayKey } from "../lib/groupByDay";
import { CameraThumbnails } from "./CameraThumbnails";
import { CameraTimeline } from "./CameraTimeline";
import { CameraViewer } from "./CameraViewer";
import "./CameraDay.css";

export interface CameraDayProps {
  date: Date;
  /** Reads the day again each time this number changes; the page's offline banner uses it. */
  reloadToken?: number;
  /**
   * What stands above the camera day, such as the date's heading. It is given what the day holds,
   * as "6 videos, 7 images" or "No footage", "Loading" while it is read, "Feed folder unreadable" when the
   * folder cannot be read, or null for any other state.
   */
  lead?: (summary: string | null) => ReactNode;
}

/** The item picked on one day. A different day means nothing is picked. */
interface Picked {
  day: string;
  name: string;
}

type FocusTarget = "previous" | "next";

const DAY_MONTH_FORMAT = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long" });
/** Elements that use the arrow keys or Space themselves, so the camera day leaves those keys alone. */
const OWN_ARROW_KEYS = "input, textarea, select, video, [contenteditable], [role='radiogroup']";
const OWN_SPACE = `button, a, ${OWN_ARROW_KEYS}`;

function targetMatches(event: KeyboardEvent, selector: string): boolean {
  return event.target instanceof Element && event.target.closest(selector) !== null;
}

/** The camera's day: its timeline, the viewer and the thumbnails, or the state that stands in for them. */
export function CameraDay({ date, reloadToken = 0, lead }: CameraDayProps) {
  const day = toDayKey(date);
  const camera = useCameraDay(day);
  const { retry, status } = camera;
  const { reportRead } = useConnection();
  const isPhone = useViewport() === "phone";
  const [picked, setPicked] = useState<Picked | null>(null);
  const [filter, setFilter] = useState<CameraFilter>("all");
  const previousRef = useRef<HTMLButtonElement>(null);
  const nextRef = useRef<HTMLButtonElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const focusAfterStep = useRef<FocusTarget | null>(null);
  const lastReloadToken = useRef(reloadToken);

  // React's way to reset state when an input changes: set it during render rather than in an effect.
  if (picked && picked.day !== day) setPicked(null);
  const items = camera.status === "loaded" ? sortItems(camera.items) : [];
  const selected = picked?.day === day ? items.find((item) => item.name === picked.name) : undefined;
  const index = selected ? items.indexOf(selected) : -1;
  const label = formatDate(date);

  // A failed read raises the page's offline banner; an answer of any kind lowers it.
  useEffect(() => {
    if (status === "offline") reportRead(false);
    else if (status !== "loading") reportRead(true);
  }, [status, reportRead]);

  useEffect(() => {
    if (lastReloadToken.current === reloadToken) return;
    lastReloadToken.current = reloadToken;
    retry();
  }, [reloadToken, retry]);

  useEffect(() => {
    if (status !== "offline") return;
    window.addEventListener("online", retry);
    return () => window.removeEventListener("online", retry);
  }, [status, retry]);

  // A step that lands on the first or last item disables the button that was pressed, which drops its focus.
  useEffect(() => {
    if (!focusAfterStep.current) return;
    (focusAfterStep.current === "previous" ? previousRef : nextRef).current?.focus();
    focusAfterStep.current = null;
  }, [selected?.name]);

  /** The words in the header slot beside the date: what the day holds, or the state that stands in for it. */
  function headerSummary(): string | null {
    if (status === "loading") return "Loading";
    if (status === "unreadable") return "Feed folder unreadable";
    return camera.status === "loaded" ? summariseItems(items) : null;
  }

  /** Steps through all the day's items, whatever the thumbnail filter shows; it stops at the ends. */
  function stepBy(direction: 1 | -1, isFromButton: boolean) {
    const target = items[index + direction];
    if (!target) return;
    setPicked({ day, name: target.name });
    const isEdge = direction === 1 ? index + 1 === items.length - 1 : index - 1 === 0;
    if (isFromButton && isEdge) focusAfterStep.current = direction === 1 ? "previous" : "next";
  }

  function togglePlaying() {
    const video = videoRef.current;
    if (!video) return;
    if (!video.paused) {
      video.pause();
      return;
    }
    // A play that a later pause or a new file cuts short rejects; nothing is lost by that.
    video.play().catch(() => undefined);
  }

  function onKeyDown(event: KeyboardEvent<HTMLElement>) {
    if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
      // The video's own controls and the filter's radios use these keys themselves.
      if (targetMatches(event, OWN_ARROW_KEYS)) return;
      event.preventDefault();
      stepBy(event.key === "ArrowRight" ? 1 : -1, false);
    } else if (event.key === " " && selected?.kind === "video") {
      // A button or the native controls already act on Space, so only the rest of the day toggles playing.
      if (targetMatches(event, OWN_SPACE)) return;
      event.preventDefault();
      togglePlaying();
    }
  }

  return (
    <>
      {lead?.(headerSummary())}
      <section aria-label={`Camera on ${label}`} className="camera-day" tabIndex={-1} onKeyDown={onKeyDown}>
        <h3 className="camera-day__sr">Camera on {label}</h3>
        {status === "loading" && (
          <div role="status" className="camera-day__loading">
            <span className="camera-day__loading-text">Loading camera footage</span>
          </div>
        )}
        <section aria-labelledby="camera-timeline-title" className="camera-card">
          <div className="camera-card__line">
            <h3 id="camera-timeline-title" className="camera-card__title">
              Timeline
            </h3>
            <span className="camera-card__note">00:00 to 24:00</span>
          </div>
          <CameraTimeline
            items={items}
            date={date}
            selectedName={selected?.name}
            isCompact={isPhone}
            isLoading={status === "loading"}
            onPick={(item) => setPicked({ day, name: item.name })}
          />
        </section>
        {status === "loading" && <CameraDaySkeleton />}
        {camera.status === "unreadable" && (
          <div role="alert" className="camera-day__error">
            <p>Can't read the feed folder. Check that it is available and try again.</p>
            <Button variant="primary" onClick={retry}>
              Retry
            </Button>
          </div>
        )}
        {camera.status === "error" && (
          <div role="alert" className="camera-day__error">
            <p>Could not load camera footage: {camera.error.message}</p>
            <Button variant="primary" onClick={retry}>
              Retry
            </Button>
          </div>
        )}
        {status === "offline" && (
          <div className="camera-card camera-day__empty">
            <p>Camera footage cannot be loaded while the server is unreachable.</p>
          </div>
        )}
        {status === "off" && (
          <div className="camera-card camera-day__empty">
            <p>No camera is set up.</p>
          </div>
        )}
        {camera.status === "loaded" && items.length === 0 && (
          <div className="camera-card camera-day__empty">
            <p>No camera footage for {DAY_MONTH_FORMAT.format(date)}.</p>
            <p className="camera-card__note">Footage shows up here when the feed folder has files for this day.</p>
          </div>
        )}
        {camera.status === "loaded" && items.length > 0 && (
          <>
            <CameraViewer
              item={selected}
              position={selected ? index + 1 : undefined}
              total={items.length}
              isPhone={isPhone}
              previousRef={previousRef}
              nextRef={nextRef}
              videoRef={videoRef}
              onPrevious={() => stepBy(-1, true)}
              onNext={() => stepBy(1, true)}
            />
            <CameraThumbnails
              items={items}
              filter={filter}
              onFilter={setFilter}
              selectedName={selected?.name}
              onPick={(item) => setPicked({ day, name: item.name })}
            />
          </>
        )}
      </section>
    </>
  );
}

const SKELETON_HOURS = 3;

/** Grey shapes where the viewer and the thumbnails will be, so the screen keeps its size while loading. */
function CameraDaySkeleton() {
  return (
    <>
      <section aria-hidden="true" className="camera-card camera-day__skeleton-viewer">
        <div className="camera-day__skeleton-stage" />
        <div className="camera-day__skeleton-meta">
          <div className="camera-day__skeleton-line" />
          <div className="camera-day__skeleton-line camera-day__skeleton-line--short" />
          <div className="camera-day__skeleton-line" />
          <div className="camera-day__skeleton-steps">
            <div className="camera-day__skeleton-button" />
            <div className="camera-day__skeleton-button" />
          </div>
        </div>
      </section>
      <section aria-hidden="true" className="camera-card">
        <div className="camera-card__line">
          <h3 className="camera-card__title">Footage by hour</h3>
          <div className="camera-day__skeleton-button camera-day__skeleton-filter" />
        </div>
        {Array.from({ length: SKELETON_HOURS }, (_, hour) => (
          <div key={hour} className="camera-day__skeleton-line" />
        ))}
      </section>
    </>
  );
}
