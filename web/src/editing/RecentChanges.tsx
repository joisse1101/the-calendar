import type { UseChangeLog } from "../hooks/useChangeLog";
import { ChangeLogBody, CHANGES_LEDE } from "./ChangeList";
import "./RecentChanges.css";

/** The side panel: the newest changes as a list. */
export function RecentChanges({ log, isOfflineBannerAbove }: { log: UseChangeLog; isOfflineBannerAbove?: boolean }) {
  return (
    <aside aria-labelledby="recent-changes-title" className="recent-changes">
      <h2 id="recent-changes-title" className="recent-changes__title">
        Recent changes
      </h2>
      <p className="recent-changes__lede">{CHANGES_LEDE}</p>
      <ChangeLogBody log={log} label="Recent changes" isOfflineBannerAbove={isOfflineBannerAbove} />
    </aside>
  );
}
