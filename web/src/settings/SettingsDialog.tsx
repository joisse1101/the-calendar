import { useEffect, useId, useRef, type KeyboardEvent, type SyntheticEvent } from "react";
import { Button } from "../components/Button";
import { SettingsPanel } from "./SettingsPanel";
import "./SettingsDialog.css";

/** Settings as a modal on tablet and desktop. Done and Escape close it, and focus returns to the opener. */
export function SettingsDialog({ onClose }: { onClose: () => void }) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    if (!dialog.open) dialog.showModal();
    // The panel takes focus, so no input opens a touch keyboard.
    dialog.focus();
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
      className="settings-dialog"
      aria-labelledby={titleId}
      tabIndex={-1}
      onKeyDown={onKeyDown}
      onCancel={onNativeCancel}
    >
      <h2 id={titleId} className="settings-dialog__title">
        Settings
      </h2>
      <SettingsPanel headingLevel={3} />
      <div className="settings-dialog__actions">
        <Button variant="primary" onClick={onClose}>
          Done
        </Button>
      </div>
    </dialog>
  );
}
