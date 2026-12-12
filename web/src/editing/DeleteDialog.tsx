import type { CalendarEvent } from "@calendar/shared";
import { useState } from "react";
import { deleteEvent } from "../api/client";
import { ApiError } from "../api/errors";
import { ConfirmDialog } from "../components/ConfirmDialog";
import { OFFLINE_WRITE_MESSAGE, useConnection } from "../hooks/useConnection";

export interface DeleteDialogProps {
  /** The event as it was when the form was opened; its version is sent with the delete. */
  event: CalendarEvent;
  /** Close the dialog without deleting (Cancel or Escape). */
  onCancel: () => void;
  /** The server accepted the delete. */
  onDeleted: () => void;
  /** The delete got 409: the event is still there and the view should be reloaded. */
  onStale: () => void;
}

type DeleteFailure = "stale" | "rate-limited" | "failed";

const FAILURE_TEXT: Record<DeleteFailure, string> = {
  stale: "This event changed meanwhile, so it was not deleted.",
  "rate-limited": "Too many requests. Try again shortly.",
  failed: "Could not delete the event. Try again.",
};

function toFailure(error: unknown): DeleteFailure {
  if (error instanceof ApiError && error.isConflict) return "stale";
  if (error instanceof ApiError && error.isRateLimited) return "rate-limited";
  return "failed";
}

/** Asks before deleting, shows the waiting state and keeps itself open with a message on failure. */
export function DeleteDialog({ event, onCancel, onDeleted, onStale }: DeleteDialogProps) {
  const [isDeleting, setIsDeleting] = useState(false);
  const [failure, setFailure] = useState<DeleteFailure | undefined>();
  const { writesDisabled } = useConnection();

  async function confirm() {
    if (isDeleting) return;
    if (failure === "stale") {
      onStale();
      return;
    }
    setFailure(undefined);
    setIsDeleting(true);
    try {
      await deleteEvent(event.id, event.version);
      onDeleted();
    } catch (error: unknown) {
      setFailure(toFailure(error));
      setIsDeleting(false);
    }
  }

  return (
    <ConfirmDialog
      open
      title={`Delete "${event.title}"?`}
      confirmLabel={failure === "stale" ? "Reload" : failure ? "Retry" : "Delete"}
      cancelLabel={failure === "stale" ? "Close" : "Cancel"}
      onConfirm={confirm}
      onCancel={onCancel}
      busy={isDeleting}
      busyText="Deleting…"
      confirmDisabled={writesDisabled && failure !== "stale"}
      destructive={failure !== "stale"}
      error={failure ? FAILURE_TEXT[failure] : writesDisabled ? OFFLINE_WRITE_MESSAGE : undefined}
    />
  );
}
