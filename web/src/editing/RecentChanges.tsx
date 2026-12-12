import type { UseChangeLog } from "../hooks/useChangeLog";
import { Button } from "../components";
import { ChangeLogBody } from "./ChangeList";
import "./RecentChanges.css";

/** How many entries the side panel lists. */
export const PANEL_ENTRY_COUNT = 10;

export interface RecentChangesProps {
  log: UseChangeLog;
  onOpenBoard: () => void;
}

/** The side panel: the newest changes as a list and a button to the full board. */
export function RecentChanges({ log, onOpenBoard }: RecentChangesProps) {
  return (
    <aside aria-labelledby="recent-changes-title" className="recent-changes">
      <h2 id="recent-changes-title" className="recent-changes__title">
        Recent changes
      </h2>
      <ChangeLogBody log={log} label="Recent changes" max={PANEL_ENTRY_COUNT} />
      <Button className="recent-changes__more" onClick={onOpenBoard}>
        See what changed
      </Button>
    </aside>
  );
}
