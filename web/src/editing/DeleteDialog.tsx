import type { CalendarEvent, SeriesScope } from "@calendar/shared";
import { useState } from "react";
import { deleteEvent } from "../api/client";
import { ApiError } from "../api/errors";
import { ConfirmDialog } from "../components/ConfirmDialog";
import { useSession } from "../session/SessionContext";
import { seriesTargetOf } from "./seriesTargetOf";

export interface DeleteDialogProps {
  /** The event as it was when the form was opened; its version is sent with the delete. */
  event: CalendarEvent;
  /** What the delete applies to, as chosen in the form; only a series occurrence uses it. */
  scope?: SeriesScope;
  /** Close the dialog without deleting (Cancel, Escape or a press outside). */
  onCancel: () => void;
  /** The server accepted the delete. */
  onDeleted: () => void;
  /** The delete got 409: the event is still there and the view should be reloaded. */
  onStale: () => void;
}

type DeleteFailure = "stale" | "rate-limited" | "failed";

const MONTH_ABBREVIATIONS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** "12 Dec" for a `yyyy-mm-dd` date. */
function shortDate(date: string): string {
  return `${Number(date.slice(8, 10))} ${MONTH_ABBREVIATIONS[Number(date.slice(5, 7)) - 1]}`;
}

/** What goes with the chosen scope, as a sentence with a leading space, or nothing for a one-off. */
function scopeSentence(scope: SeriesScope, occurrenceDate: string): string {
  if (scope === "one") return ` Only the one on ${shortDate(occurrenceDate)}.`;
  if (scope === "following") return ` The one on ${shortDate(occurrenceDate)} and every one after it.`;
  return " Every event in the series.";
}

function failureText(failure: DeleteFailure, title: string): string {
  if (failure === "stale") return "This event changed meanwhile, so it was not deleted.";
  if (failure === "rate-limited") return "Too many requests. Try again shortly.";
  return `Couldn't delete "${title}". Check your connection and try again.`;
}

function toFailure(error: unknown): DeleteFailure {
  if (error instanceof ApiError && error.isConflict) return "stale";
  if (error instanceof ApiError && error.isRateLimited) return "rate-limited";
  return "failed";
}

/** Asks before deleting, shows the waiting state and keeps itself open with a message on failure. */
export function DeleteDialog({ event, scope = "one", onCancel, onDeleted, onStale }: DeleteDialogProps) {
  const [isDeleting, setIsDeleting] = useState(false);
  const [failure, setFailure] = useState<DeleteFailure | undefined>();
  const { name } = useSession();
  const target = seriesTargetOf(event, scope);
  const which = target.occurrenceDate === undefined ? "" : scopeSentence(scope, target.occurrenceDate);

  async function confirm() {
    if (isDeleting) return;
    if (failure === "stale") {
      onStale();
      return;
    }
    setFailure(undefined);
    setIsDeleting(true);
    try {
      await deleteEvent(event.id, event.version, target);
      onDeleted();
    } catch (error: unknown) {
      setFailure(toFailure(error));
      setIsDeleting(false);
    }
  }

  return (
    <ConfirmDialog
      open
      title="Delete this event?"
      message={`This removes "${event.title}" for everyone.${which} The change is recorded under ${name}.`}
      confirmLabel={failure === "stale" ? "Reload" : "Delete event"}
      cancelLabel={failure === "stale" ? "Close" : "Cancel"}
      onConfirm={confirm}
      onCancel={onCancel}
      busy={isDeleting}
      busyText="Deleting…"
      destructive={failure !== "stale"}
      error={failure ? failureText(failure, event.title) : undefined}
    />
  );
}
