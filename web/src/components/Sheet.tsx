import { useEffect, useId, useRef, type KeyboardEvent, type ReactNode } from "react";
import "./Sheet.css";

export interface SheetProps {
  /** The visible heading and the accessible name of the dialog. */
  title: string;
  onClose: () => void;
  /** False where the content brings its own way to close. */
  hasCloseButton?: boolean;
  /** An extra class on the panel, for content that brings its own surface. */
  className?: string;
  /** Where focus goes on open: the first control (default), or the panel itself so that no input opens a touch keyboard. */
  initialFocus?: "first" | "panel";
  children: ReactNode;
}

const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

/** A panel docked to the bottom of the screen: focus is trapped inside, Escape closes it, and focus returns to the opener. */
export function Sheet({ title, onClose, hasCloseButton = true, className, initialFocus = "first", children }: SheetProps) {
  const rootRef = useRef<HTMLDivElement>(null);
  const bodyRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const titleId = useId();

  useEffect(() => {
    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    // Runs once on open; a later change of the prop must not move focus.
    if (initialFocus === "panel") rootRef.current?.focus();
    else (bodyRef.current?.querySelector<HTMLElement>(FOCUSABLE) ?? closeRef.current)?.focus();
    return () => opener?.focus();
  }, []);

  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key === "Escape") {
      event.preventDefault();
      event.stopPropagation();
      onClose();
      return;
    }
    if (event.key !== "Tab" || !rootRef.current) return;
    const items = [...rootRef.current.querySelectorAll<HTMLElement>(FOCUSABLE)];
    if (items.length === 0) return;
    const first = items[0];
    const last = items[items.length - 1];
    const active = document.activeElement;
    if (event.shiftKey && (active === first || !rootRef.current.contains(active))) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && (active === last || !rootRef.current.contains(active))) {
      event.preventDefault();
      first.focus();
    }
  }

  return (
    <div className="sheet">
      <div className="sheet__backdrop" aria-hidden="true" onClick={onClose} />
      <div
        ref={rootRef}
        className={className ? `sheet__panel ${className}` : "sheet__panel"}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        onKeyDown={onKeyDown}
      >
        <div className="sheet__header">
          <h2 id={titleId} className="sheet__title">
            {title}
          </h2>
          {hasCloseButton && (
            <button ref={closeRef} type="button" className="sheet__close" onClick={onClose}>
              Close
            </button>
          )}
        </div>
        <div ref={bodyRef} className="sheet__body">
          {children}
        </div>
      </div>
    </div>
  );
}
