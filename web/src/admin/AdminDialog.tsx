import { useEffect, useId, useRef, type KeyboardEvent, type ReactNode, type SyntheticEvent } from "react";
import { Sheet } from "../components";
import { useViewport } from "../hooks/useViewport";
import "../editing/EventForm.css";

export interface AdminDialogProps {
  title: string;
  /** The content starts with an intro line, which then sits close under the title. */
  hasIntro?: boolean;
  /** Escape, or the form's own Cancel. */
  onClose: () => void;
  children: ReactNode;
}

const INTRO_CLASS = "admin-dialog--intro";

/** A modal dialog with the event form's surface; focus starts in the first field and returns to the opener. */
function ModalDialog({ title, hasIntro, onClose, children }: AdminDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    if (!dialog.open) dialog.showModal();
    dialog.querySelector<HTMLElement>("input")?.focus();
    return () => {
      if (dialog.open) dialog.close();
      // The native dialog restores focus in browsers; this keeps it true where it does not (jsdom).
      opener?.focus();
    };
  }, []);

  function onKeyDown(event: KeyboardEvent<HTMLDialogElement>) {
    if (event.key !== "Escape") return;
    event.preventDefault();
    onClose();
  }

  // The native cancel event is the browser's Escape; route it to the same close action.
  function onNativeCancel(event: SyntheticEvent<HTMLDialogElement>) {
    event.preventDefault();
    onClose();
  }

  return (
    <dialog
      ref={dialogRef}
      className={hasIntro ? `event-form ${INTRO_CLASS}` : "event-form"}
      aria-labelledby={titleId}
      onKeyDown={onKeyDown}
      onCancel={onNativeCancel}
    >
      <h2 id={titleId} className="event-form__title">
        {title}
      </h2>
      {children}
    </dialog>
  );
}

/** A bottom sheet on a phone and a modal dialog on wider screens. */
export function AdminDialog(props: AdminDialogProps) {
  const isPhone = useViewport() === "phone";
  if (!isPhone) return <ModalDialog {...props} />;
  return (
    <Sheet
      title={props.title}
      onClose={props.onClose}
      hasCloseButton={false}
      className={props.hasIntro ? `event-form__sheet admin-dialog ${INTRO_CLASS}` : "event-form__sheet admin-dialog"}
    >
      {props.children}
    </Sheet>
  );
}
