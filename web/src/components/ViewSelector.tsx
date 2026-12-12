import { useRef, type KeyboardEvent } from "react";
import "./ViewSelector.css";

export const VIEWS = ["month", "week", "day"] as const;
export type View = (typeof VIEWS)[number];

const VIEW_LABELS: Record<View, string> = { month: "Month", week: "Week", day: "Day" };

export interface ViewSelectorProps {
  value: View;
  onChange: (view: View) => void;
}

export function ViewSelector({ value, onChange }: ViewSelectorProps) {
  const refs = useRef<Record<View, HTMLButtonElement | null>>({ month: null, week: null, day: null });

  function select(view: View) {
    onChange(view);
    refs.current[view]?.focus();
  }

  function onKeyDown(event: KeyboardEvent) {
    const index = VIEWS.indexOf(value);
    if (event.key === "ArrowRight" || event.key === "ArrowDown") {
      event.preventDefault();
      select(VIEWS[(index + 1) % VIEWS.length]);
    } else if (event.key === "ArrowLeft" || event.key === "ArrowUp") {
      event.preventDefault();
      select(VIEWS[(index + VIEWS.length - 1) % VIEWS.length]);
    }
  }

  return (
    <div role="radiogroup" aria-label="View" className="view-selector" onKeyDown={onKeyDown}>
      {VIEWS.map((view) => (
        <button
          key={view}
          type="button"
          role="radio"
          aria-checked={view === value}
          tabIndex={view === value ? 0 : -1}
          ref={(el) => {
            refs.current[view] = el;
          }}
          className="view-selector__option"
          onClick={() => select(view)}
        >
          {VIEW_LABELS[view]}
        </button>
      ))}
    </div>
  );
}
