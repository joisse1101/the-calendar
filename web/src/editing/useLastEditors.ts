import type { ChangeLogEntry } from "@calendar/shared";
import { useEffect, useRef, useState } from "react";
import { listChangeLog } from "../api/client";
import { CHANGE_LIMIT } from "./ChangeList";

/** The largest page the server gives. */
const OLDER_PAGE_SIZE = 200;
/** How far back a badge is looked for; it also keeps the reads well under the rate limit. */
const MAX_OLDER_PAGES = 10;

/** An unbroken run of the change log, reduced to the newest editor of each event in it. */
interface LogRun {
  newestId: number;
  oldestId: number;
  /** Event id -> name from its newest entry in the run. */
  names: ReadonlyMap<number, string>;
  olderPages: number;
  /** True when nothing older is left to read. */
  isComplete: boolean;
}

/** Entries come newest first, so the first name seen for an event is its newest. */
function namesByEvent(entries: readonly ChangeLogEntry[]): Map<number, string> {
  const names = new Map<number, string>();
  for (const entry of entries) {
    if (!names.has(entry.eventId)) names.set(entry.eventId, entry.editor);
  }
  return names;
}

/** Takes in the newest page. Where it no longer reaches the run, entries are missing between, so the run starts again. */
function addNewest(run: LogRun | undefined, entries: readonly ChangeLogEntry[]): LogRun | undefined {
  if (entries.length === 0) return run;
  const newestId = entries[0].id;
  const oldestId = entries[entries.length - 1].id;
  if (!run || oldestId > run.newestId || newestId < run.newestId) {
    const isComplete = entries.length < CHANGE_LIMIT;
    return { newestId, oldestId, names: namesByEvent(entries), olderPages: 0, isComplete };
  }
  if (newestId === run.newestId) return run;
  return { ...run, newestId, names: new Map([...run.names, ...namesByEvent(entries)]) };
}

function addOlder(run: LogRun, page: readonly ChangeLogEntry[]): LogRun {
  return {
    newestId: run.newestId,
    oldestId: page.at(-1)?.id ?? run.oldestId,
    names: new Map([...namesByEvent(page), ...run.names]),
    olderPages: run.olderPages + 1,
    isComplete: page.length < OLDER_PAGE_SIZE,
  };
}

const NO_NAMES: ReadonlyMap<number, string> = new Map();

/**
 * Event id -> name of its last editor. `newest` is the newest page of the log. For shown events
 * that are not in it, older pages are read one at a time, and each page is read only once.
 */
export function useLastEditors(newest: readonly ChangeLogEntry[], shownIds: readonly number[]): ReadonlyMap<number, string> {
  const [run, setRun] = useState<LogRun | undefined>();
  const isReading = useRef(false);

  useEffect(() => {
    setRun((previous) => addNewest(previous, newest));
  }, [newest]);

  useEffect(() => {
    if (!run || run.isComplete || run.olderPages >= MAX_OLDER_PAGES || isReading.current) return;
    if (shownIds.every((id) => run.names.has(id))) return;
    const before = run.oldestId;
    isReading.current = true;
    listChangeLog(OLDER_PAGE_SIZE, before).then(
      (page) => {
        isReading.current = false;
        // A run that restarted meanwhile does not take the page; the copy makes this effect look again.
        setRun((previous) => (previous?.oldestId === before ? addOlder(previous, page) : previous && { ...previous }));
      },
      () => {
        // A badge is extra: the change list reports a lost connection, and the next
        // log reload or change of shown events tries this page again.
        isReading.current = false;
      },
    );
  }, [run, shownIds, newest]);

  return run?.names ?? NO_NAMES;
}
