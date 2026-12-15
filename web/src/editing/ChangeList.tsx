import type { ChangeLogEntry } from "@calendar/shared";
import { Button, EditorBadge, OfflineBanner } from "../components";
import type { UseChangeLog } from "../hooks/useChangeLog";
import { formatShortDay } from "../lib/calendarDates";
import { formatChangeTime } from "../lib/changeTime";
import { firstName } from "../lib/people";
import "./ChangeList.css";

/** How many of the newest changes the panel and the Changes tab show. */
export const CHANGE_LIMIT = 50;

/** The line under the "Recent changes" heading. */
export const CHANGES_LEDE = "Every change is saved under the name on the device that made it.";

export interface ChangeListProps {
  /** Accessible name of the list. */
  label: string;
  entries: ChangeLogEntry[];
}

/** "(this event, 12 Dec)", "(this and following, 12 Dec)" or "(all events)"; nothing for a one-off. */
export function scopeText({ scope, occurrenceDate }: Pick<ChangeLogEntry, "scope" | "occurrenceDate">): string {
  if (scope === null) return "";
  if (scope === "all") return "(all events)";
  const [year, month, day] = (occurrenceDate ?? "").split("-").map(Number);
  const when = occurrenceDate ? `, ${formatShortDay(new Date(year, month - 1, day))}` : "";
  return `(${scope === "one" ? "this event" : "this and following"}${when})`;
}

/** The change log as a list, newest first (the order the server gives). Names and titles are plain text. */
export function ChangeList({ label, entries }: ChangeListProps) {
  return (
    <ul aria-label={label} className="change-list">
      {entries.map((entry) => (
        <li key={entry.id} className="change-list__item">
          <EditorBadge name={entry.editor} />
          <div className="change-list__body">
            <span className="change-list__text">
              <strong>{firstName(entry.editor)}</strong>{" "}
              <span className={`change-list__verb change-list__verb--${entry.action}`}>{entry.action}</span>{" "}
              <strong>{entry.eventTitle}</strong>
              {entry.scope !== null && <> {scopeText(entry)}</>}
            </span>
            <time className="change-list__time" dateTime={entry.at}>
              {formatChangeTime(entry.at)}
            </time>
          </div>
        </li>
      ))}
    </ul>
  );
}

export interface ChangeLogBodyProps {
  log: UseChangeLog;
  label: string;
  /** True where the page's own offline banner sits right above, so the list does not repeat it. */
  isOfflineBannerAbove?: boolean;
}

/** Loading, offline, error with retry, empty and list states of a change log. */
export function ChangeLogBody({ log, label, isOfflineBannerAbove = false }: ChangeLogBodyProps) {
  const { entries, status, error, reload } = log;
  if (status === "loading") {
    return <p className="change-list__status">Loading changes…</p>;
  }
  if (status === "error" && entries.length === 0) {
    if (error?.isNetworkFailure) {
      return isOfflineBannerAbove ? null : <OfflineBanner onRetry={reload} />;
    }
    return (
      <div role="alert" className="change-list__error">
        <p className="change-list__message">
          {error?.isRateLimited ? "Too many requests. Try again shortly." : "Could not load the changes."}
        </p>
        <Button onClick={reload}>Try again</Button>
      </div>
    );
  }
  if (entries.length === 0) {
    return <p className="change-list__status change-list__status--empty">No changes yet. Add, edit or delete an event and it shows up here.</p>;
  }
  return <ChangeList label={label} entries={entries} />;
}
