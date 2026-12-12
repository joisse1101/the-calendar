import { useEffect, useId, useRef, type KeyboardEvent, type SyntheticEvent } from "react";
import "./ConfirmDialog.css";

export interface ConfirmDialogProps {
  open: boolean;
  title: string;
  /** What confirming does, under the title. */
  message?: string;
  confirmLabel: string;
  cancelLabel: string;
  onConfirm: () => void;
  onCancel: () => void;
  /** While true both actions are disabled, Escape is ignored and `busyText` is announced. */
  busy?: boolean;
  busyText?: string;
  /** Fills the confirm action in the danger colour, for an action that destroys data. */
  destructive?: boolean;
  /** A failure shown under the title; the dialog stays open so the user can retry or cancel. */
  error?: string;
}

const FOCUSABLE = "button, [href], input, select, textarea, [tabindex]:not([tabindex='-1'])";

export function ConfirmDialog({
  open,
  title,
  message,
  confirmLabel,
  cancelLabel,
  onConfirm,
  onCancel,
  busy = false,
  busyText,
  destructive = false,
  error,
}: ConfirmDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const cancelRef = useRef<HTMLButtonElement>(null);
  // True while a press that began on the backdrop is down; a drag out of the dialog does not count.
  const isPressedOutside = useRef(false);
  const titleId = useId();
  const messageId = useId();

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!open || !dialog) return;
    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    if (!dialog.open) dialog.showModal();
    // The harmless choice has the focus, so a stray Enter destroys nothing.
    cancelRef.current?.focus();
    return () => {
      if (dialog.open) dialog.close();
      // The native dialog restores focus in browsers; this keeps it true where it does not (jsdom).
      opener?.focus();
    };
  }, [open]);

  function onKeyDown(event: KeyboardEvent<HTMLDialogElement>) {
    if (event.key === "Escape") {
      event.preventDefault();
      if (!busy) onCancel();
      return;
    }
    if (event.key !== "Tab") return;
    const controls = Array.from(event.currentTarget.querySelectorAll<HTMLElement>(FOCUSABLE));
    const first = controls[0];
    const last = controls[controls.length - 1];
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  }

  // The native cancel event is the browser's Escape; route it to the same cancel action.
  function onNativeCancel(event: SyntheticEvent<HTMLDialogElement>) {
    event.preventDefault();
    if (!busy) onCancel();
  }

  // The content fills the dialog, so a press whose target is the dialog itself landed on the backdrop.
  return (
    <dialog
      ref={dialogRef}
      className="confirm-dialog"
      aria-labelledby={titleId}
      aria-describedby={message ? messageId : undefined}
      onKeyDown={onKeyDown}
      onCancel={onNativeCancel}
      onPointerDown={(event) => {
        isPressedOutside.current = event.target === event.currentTarget;
      }}
      onClick={(event) => {
        if (isPressedOutside.current && event.target === event.currentTarget && !busy) onCancel();
        isPressedOutside.current = false;
      }}
    >
      <div className="confirm-dialog__body">
        <h2 id={titleId} className="confirm-dialog__title">
          {title}
        </h2>
        {message && (
          <p id={messageId} className="confirm-dialog__message">
            {message}
          </p>
        )}
        {busy && busyText && (
          <p role="status" className="confirm-dialog__message">
            {busyText}
          </p>
        )}
        {error && (
          <p role="alert" className="confirm-dialog__message confirm-dialog__message--error">
            {error}
          </p>
        )}
        <div className="confirm-dialog__actions">
          <button
            type="button"
            className={destructive ? "confirm-dialog__button confirm-dialog__button--danger" : "confirm-dialog__button"}
            disabled={busy}
            onClick={onConfirm}
          >
            {confirmLabel}
          </button>
          <button ref={cancelRef} type="button" className="confirm-dialog__button" disabled={busy} onClick={onCancel}>
            {cancelLabel}
          </button>
        </div>
      </div>
    </dialog>
  );
}
