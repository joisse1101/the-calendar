import type { UseChangeLog } from "../hooks/useChangeLog";
import { ChangeLogBody, CHANGES_LEDE } from "./ChangeList";
import "./RecentChanges.css";

/** The phone's Changes tab: the same list as the side panel, under the page's "Recent changes" title. */
export function ChangesTab({ log }: { log: UseChangeLog }) {
  return (
    <div className="changes-tab">
      <p className="recent-changes__lede">{CHANGES_LEDE}</p>
      <ChangeLogBody log={log} label="Recent changes" isOfflineBannerAbove />
    </div>
  );
}
