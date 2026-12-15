import type { CalendarEvent } from "@calendar/shared";
import { useState } from "react";
import { deleteEvent } from "../api/client";
import { ApiError } from "../api/errors";
import { ConfirmDialog } from "../components/ConfirmDialog";
import { useSession } from "../session/SessionContext";
import { seriesTargetOf } from "./seriesTargetOf";

export interface DeleteDialogProps {
  /** The event as it was when the form was opened; its version is sent with the delete. */
  event: CalendarEvent;
  /** Close the dialog without deleting (Cancel, Escape or a press outside). */
  onCancel: () => void;
  /** The server accepted the delete. */
  onDeleted: () => void;
  /** The delete got 409: the event is still there and the view should be reloaded. */
  onStale: () => void;
}

type DeleteFailure = "stale" | "rate-limited" | "failed";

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
export function DeleteDialog({ event, onCancel, onDeleted, onStale }: DeleteDialogProps) {
  const [isDeleting, setIsDeleting] = useState(false);
  const [failure, setFailure] = useState<DeleteFailure | undefined>();
  const { name } = useSession();

  async function confirm() {
    if (isDeleting) return;
    if (failure === "stale") {
      onStale();
      return;
    }
    setFailure(undefined);
    setIsDeleting(true);
    try {
      await deleteEvent(event.id, event.version, seriesTargetOf(event));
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
      message={`This removes "${event.title}" for everyone. The change is recorded under ${name}.`}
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
