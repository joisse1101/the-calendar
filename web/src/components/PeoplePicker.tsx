import { useId, type ReactNode } from "react";
import { peopleColourClass, peopleMarks, peopleText, pickedPeople, togglePerson } from "../lib/eventPeople";
import { useSession } from "../session/SessionContext";
import "./PeopleMarks.css";
import "./PeoplePicker.css";

export interface PeoplePickerProps {
  /** Names the group, as visible text. */
  label: string;
  /** Name ids; empty means Everyone. */
  value: readonly number[];
  onChange: (people: number[]) => void;
  /** Ids offered even when disabled or unknown, so that an event that names one can drop it. */
  alsoOffered?: readonly number[];
  /** Puts the label on its own row and leaves out the divider, as in the event form. */
  isStacked?: boolean;
}

interface ToggleProps {
  isPressed: boolean;
  colourClass: string;
  onClick: () => void;
  text: string;
  mark?: ReactNode;
}

function Toggle({ isPressed, colourClass, onClick, text, mark }: ToggleProps) {
  return (
    <button type="button" className={`people-picker__toggle ${colourClass}`} aria-pressed={isPressed} onClick={onClick}>
      {mark}
      {/* The text is repeated in data-text so the CSS can keep room for the bold of the pressed state. */}
      <span className="people-picker__text" data-text={text}>
        {text}
      </span>
    </button>
  );
}

/** Everyone, Just me, or any mix of names. */
export function PeoplePicker({ label, value, onChange, alsoOffered = [], isStacked = false }: PeoplePickerProps) {
  const { names, nameId } = useSession();
  const labelId = useId();
  const enabled = names.filter((entry) => !entry.isDisabled).map((entry) => entry.id);
  const offered = [...new Set([...enabled, ...alsoOffered])].sort((a, b) => a - b);
  const isEveryone = value.length === 0;
  const justMe = pickedPeople([nameId], names);

  return (
    <div role="group" aria-labelledby={labelId} className={isStacked ? "people-picker people-picker--stacked" : "people-picker"}>
      <span id={labelId} className="people-picker__label">
        {label}
      </span>
      <Toggle text="Everyone" colourClass="p-all" isPressed={isEveryone} onClick={() => onChange([])} />
      <Toggle
        text="Just me"
        colourClass="p-all"
        isPressed={value.length === 1 && value[0] === nameId}
        onClick={() => onChange(justMe)}
      />
      <span className="people-picker__divider" aria-hidden="true" />
      {offered.map((id) => {
        const colourClass = peopleColourClass([id], names);
        return (
          <Toggle
            key={id}
            text={peopleText([id], names)}
            colourClass={colourClass}
            isPressed={isEveryone ? enabled.includes(id) : value.includes(id)}
            onClick={() => onChange(togglePerson(value, id, names))}
            mark={
              <span className={`pmark ${colourClass}`} aria-hidden="true">
                {peopleMarks([id], names).marks[0].text}
              </span>
            }
          />
        );
      })}
    </div>
  );
}
