import { useEffect, useRef, useState } from "react";
import { getCameraDays } from "../api/client";
import { stateOfFailure, type CameraDayState } from "./useCameraDay";

/** What is known about the camera feed. "unknown" holds until the first answer. */
export type CameraFeed = "unknown" | "off" | "on";

export interface UseCameraDays {
  /** "off" once the server said no feed is configured; "on" once it said it is, readable or not. */
  feed: CameraFeed;
  /** The dates in the last range read that have footage. */
  days: ReadonlySet<string>;
  /** How the read of the current range ended: "loaded" gives `days`; "off" is final. */
  status: CameraDayState["status"];
}

const NO_DAYS: ReadonlySet<string> = new Set();

/**
 * Reads which dates from `from` to `to` (YYYY-MM-DD) have footage, again when the range changes.
 * Once the server answers "off" no further request is made, because a feed is set at start-up.
 * Once it is "on", a later failed read keeps it on, so the switch does not vanish while offline.
 */
export function useCameraDays(from: string, to: string): UseCameraDays {
  const [feed, setFeed] = useState<CameraFeed>("unknown");
  const [read, setRead] = useState<{ range: string; days: ReadonlySet<string>; status: UseCameraDays["status"] }>({
    range: "",
    days: NO_DAYS,
    status: "loading",
  });
  const isOff = useRef(false);
  const range = `${from}|${to}`;

  useEffect(() => {
    if (isOff.current) return;
    let isCurrent = true;
    getCameraDays(from, to).then(
      (body) => {
        if (!isCurrent) return;
        if (body.state === "off") {
          isOff.current = true;
          setFeed("off");
          setRead({ range, days: NO_DAYS, status: "off" });
          return;
        }
        setFeed("on");
        setRead({ range, days: new Set(body.days), status: "loaded" });
      },
      (error: unknown) => {
        if (!isCurrent) return;
        const { status } = stateOfFailure(error);
        // An unreadable feed is a configured one; any other failure says nothing about that.
        if (status === "unreadable") setFeed("on");
        setRead({ range, days: NO_DAYS, status });
      },
    );
    return () => {
      isCurrent = false;
    };
  }, [from, to, range]);

  // Until the effect has caught up with a new range, the answer still holds the previous one.
  const isCurrentRange = read.range === range;
  return {
    feed,
    days: isCurrentRange ? read.days : NO_DAYS,
    status: isCurrentRange ? read.status : "loading",
  };
}
