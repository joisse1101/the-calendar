import { Button } from "../components";
import { useChangeLog } from "../hooks/useChangeLog";
import { ChangeLogBody } from "./ChangeList";
import "./ChangesBoard.css";

/** How many entries the board asks the server for. */
export const BOARD_ENTRY_LIMIT = 200;

export interface ChangesBoardProps {
  onBack: () => void;
}

/** The read-changes board: the same list as the panel with a larger limit, and a way back. */
export function ChangesBoard({ onBack }: ChangesBoardProps) {
  const log = useChangeLog(BOARD_ENTRY_LIMIT);
  return (
    <section aria-labelledby="changes-board-title" className="changes-board">
      <div className="changes-board__header">
        <h2 id="changes-board-title" className="changes-board__title">
          What changed
        </h2>
        <Button onClick={onBack}>Back to calendar</Button>
      </div>
      <ChangeLogBody log={log} label="All changes" />
    </section>
  );
}
