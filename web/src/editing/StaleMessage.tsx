import type { ChangeLogEntry } from "@calendar/shared";
import { Button } from "../components";
import { formatChangeTime } from "../lib/changeTime";

export interface StaleMessageProps {
  /** "changed": someone saved a newer version. "deleted": someone removed the event. */
  kind: "changed" | "deleted";
  /** The change log's newest entry for the event, when it could be read. */
  change?: ChangeLogEntry;
  /** Fetches and shows the latest saved event; only given for "changed". */
  onReload?: () => void;
  /** True while the latest event is being fetched. */
  isReloading?: boolean;
  /** True when the last reload attempt failed for a reason other than the event being gone. */
  reloadFailed?: boolean;
}

/** The change time as it reads inside a sentence: "just now", "2 min ago", "on Mon, 08:20". */
function whenInSentence(iso: string): string {
  const when = formatChangeTime(iso);
  if (when.endsWith("ago")) return when;
  if (when.startsWith("Just") || when.startsWith("Yesterday")) return when[0].toLowerCase() + when.slice(1);
  return `on ${when}`;
}

/** The edit-clash banner: what happened, and the one choice the person has. */
export function StaleMessage({ kind, change, onReload, isReloading = false, reloadFailed = false }: StaleMessageProps) {
  if (kind === "deleted") {
    return (
      <div role="alert" className="event-form__clash">
        <p className="event-form__banner">
          Someone deleted this event while you were editing it. Your text is still here. Cancel closes the form.
        </p>
      </div>
    );
  }
  const who = change ? `${change.editor} changed this event ${whenInSentence(change.at)}.` : "Someone changed this event.";
  return (
    <div role="alert" className="event-form__clash">
      <p className="event-form__banner">
        {who} Reload to see their version.
        {reloadFailed && " The latest version could not be loaded. Try again."}
      </p>
      {onReload && (
        <Button variant="primary" className="event-form__reload" disabled={isReloading} onClick={onReload}>
          {isReloading ? "Reloading…" : "Reload their version"}
        </Button>
      )}
    </div>
  );
}
