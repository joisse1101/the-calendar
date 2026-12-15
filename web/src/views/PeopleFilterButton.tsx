import { useState } from "react";
import { Button, PeoplePicker, Sheet } from "../components";
import { PeopleMarks } from "../components/PeopleMarks";
import { peopleText } from "../lib/eventPeople";
import { useSessionNames } from "../session/SessionContext";
import "./PeopleFilterButton.css";

export interface PeopleFilterButtonProps {
  /** Name ids; empty means Everyone. */
  value: readonly number[];
  onChange: (people: number[]) => void;
}

/** The phone's filter: a button that says whose events show, and the sheet that changes it. */
export function PeopleFilterButton({ value, onChange }: PeopleFilterButtonProps) {
  const names = useSessionNames();
  const [isOpen, setOpen] = useState(false);
  return (
    <>
      <button type="button" className="filter-button" aria-haspopup="dialog" onClick={() => setOpen(true)}>
        <span className="filter-button__text">
          Showing: <strong>{peopleText(value, names)}</strong>
        </span>
        {/* The text already says who, so the marks are not announced again. */}
        <span className="filter-button__marks" aria-hidden="true">
          <PeopleMarks people={value} />
        </span>
      </button>
      {isOpen && (
        <Sheet title="Whose calendar" hasCloseButton={false} className="filter-sheet__panel" onClose={() => setOpen(false)}>
          <div className="filter-sheet">
            <PeoplePicker label="Show events for" value={value} onChange={onChange} isStacked />
            <Button variant="primary" onClick={() => setOpen(false)}>
              Done
            </Button>
          </div>
        </Sheet>
      )}
    </>
  );
}
