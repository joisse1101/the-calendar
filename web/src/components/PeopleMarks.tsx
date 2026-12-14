import { peopleFullNames, peopleMarks } from "../lib/eventPeople";
import { useSessionNames } from "../session/SessionContext";
import { PeopleIcon } from "./icons";
import "./PeopleMarks.css";

export interface PeopleMarksProps {
  /** Name ids; empty means Everyone. */
  people: readonly number[];
}

/** A group icon or up to three marks and "+N", announced with the full names. */
export function PeopleMarks({ people }: PeopleMarksProps) {
  const names = useSessionNames();
  const { isEveryone, marks, hiddenCount } = peopleMarks(people, names);
  const fullNames = peopleFullNames(people, names);
  return (
    <span className="pmarks" role="img" aria-label={fullNames} title={fullNames}>
      {isEveryone && (
        <span className="pmark p-all">
          <PeopleIcon />
        </span>
      )}
      {marks.map((mark) => (
        <span key={mark.id} className={`pmark ${mark.colourClass}`}>
          {mark.text}
        </span>
      ))}
      {hiddenCount > 0 && <span className="pmore">+{hiddenCount}</span>}
    </span>
  );
}
