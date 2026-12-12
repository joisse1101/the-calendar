import { Button } from "../components";

export interface StaleMessageProps {
  /** "changed": someone saved a newer version. "deleted": someone removed the event. */
  kind: "changed" | "deleted";
  /** Fetches and shows the latest saved event; only given for "changed". */
  onReload?: () => void;
  /** True while the latest event is being fetched. */
  isReloading?: boolean;
  /** True when the last reload attempt failed for a reason other than the event being gone. */
  reloadFailed?: boolean;
}

/** The edit-clash banner: what happened, and the one choice the person has. */
export function StaleMessage({ kind, onReload, isReloading = false, reloadFailed = false }: StaleMessageProps) {
  if (kind === "deleted") {
    return (
      <div role="alert" className="event-form__message">
        <p className="event-form__message-text">
          Someone deleted this event while you were editing it. Your text is still here. Cancel closes the form.
        </p>
      </div>
    );
  }
  return (
    <div role="alert" className="event-form__message">
      <p className="event-form__message-text">
        This event changed while you were editing it. Your text is still here.
        {reloadFailed && " The latest version could not be loaded. Try again."}
      </p>
      {onReload && (
        <Button className="event-form__reload" disabled={isReloading} onClick={onReload}>
          {isReloading ? "Reloading…" : "Reload their version"}
        </Button>
      )}
    </div>
  );
}
