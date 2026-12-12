import type { ChangeLogEntry } from "@calendar/shared";
import { Button } from "../components";
import type { UseChangeLog } from "../hooks/useChangeLog";
import "./ChangeList.css";

export interface ChangeListProps {
  /** Accessible name of the list. */
  label: string;
  entries: ChangeLogEntry[];
  /** Shows at most this many entries. */
  max?: number;
}

/** The wording of one entry: "<name> added|edited|removed <event title>". Plain text only. */
export function describeChange(entry: ChangeLogEntry): string {
  return `${entry.editor} ${entry.action} ${entry.eventTitle}`;
}

/** The change log as a list, newest first (the order the server gives). */
export function ChangeList({ label, entries, max }: ChangeListProps) {
  const shown = max === undefined ? entries : entries.slice(0, max);
  return (
    <ul aria-label={label} className="change-list">
      {shown.map((entry) => (
        <li key={entry.id} className="change-list__item">
          <span className="change-list__text">{describeChange(entry)}</span>
          <time className="change-list__time" dateTime={entry.at}>
            {new Date(entry.at).toLocaleString()}
          </time>
        </li>
      ))}
    </ul>
  );
}

export interface ChangeLogBodyProps {
  log: UseChangeLog;
  label: string;
  max?: number;
}

/** Loading, error with retry, empty and list states of a change log. */
export function ChangeLogBody({ log, label, max }: ChangeLogBodyProps) {
  const { entries, status, error, reload } = log;
  if (status === "loading") {
    return <p className="change-list__status">Loading changes…</p>;
  }
  if (status === "error" && entries.length === 0) {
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
    return <p className="change-list__status">No changes yet.</p>;
  }
  return <ChangeList label={label} entries={entries} max={max} />;
}
