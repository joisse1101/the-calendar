import { Button } from "../components";

export interface StaleMessageProps {
  /** Replaces the form with the server's copy; omitted when the server sent none. */
  onReload?: () => void;
}

/**
 * Shown when a save gets 409. Kept as one small component so the edit-clash screen
 * (change E) can replace it without touching the form.
 */
export function StaleMessage({ onReload }: StaleMessageProps) {
  return (
    <div role="alert" className="event-form__message">
      <p className="event-form__message-text">This event changed while you were editing it. Your input is still here.</p>
      {onReload && (
        <Button onClick={onReload}>Reload event</Button>
      )}
    </div>
  );
}
