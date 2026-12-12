import { Button } from "./Button";
import "./OfflineBanner.css";

export const OFFLINE_MESSAGE = "Can't reach the server. What you see may be out of date.";

/** Says that the server cannot be reached and offers to read again. */
export function OfflineBanner({ onRetry }: { onRetry: () => void }) {
  return (
    <div role="alert" className="offline-banner">
      <span className="offline-banner__message">{OFFLINE_MESSAGE}</span>
      <Button onClick={onRetry}>Retry</Button>
    </div>
  );
}
