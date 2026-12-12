import { useId, useRef, type KeyboardEvent } from "react";
import "./ViewSelector.css";

export const VIEWS = ["month", "week", "day"] as const;
export type View = (typeof VIEWS)[number];

export interface SelectorOption<T extends string> {
  value: T;
  label: string;
}

const VIEW_OPTIONS: ReadonlyArray<SelectorOption<View>> = [
  { value: "month", label: "Month" },
  { value: "week", label: "Week" },
  { value: "day", label: "Day" },
];

export interface ViewSelectorProps<T extends string = View> {
  value: T;
  onChange: (value: T) => void;
  /** The choices, in order. Defaults to Month, Week and Day. */
  options?: ReadonlyArray<SelectorOption<T>>;
  /** Names the group; shown above the row only when `showLabel` is set. */
  label?: string;
  showLabel?: boolean;
}

/** A segmented row of exclusive choices, moved through with the arrow keys. */
export function ViewSelector<T extends string = View>({
  value,
  onChange,
  // Without `options` the caller is choosing a view, so T is View.
  options = VIEW_OPTIONS as ReadonlyArray<SelectorOption<string>> as ReadonlyArray<SelectorOption<T>>,
  label = "View",
  showLabel = false,
}: ViewSelectorProps<T>) {
  const refs = useRef(new Map<T, HTMLButtonElement>());
  const labelId = useId();
  const selected = options.findIndex((option) => option.value === value);
  // A value outside the options still leaves one option reachable by Tab.
  const tabbable = Math.max(selected, 0);

  function select(next: T) {
    onChange(next);
    refs.current.get(next)?.focus();
  }

  function step(offset: number) {
    select(options[(tabbable + offset + options.length) % options.length].value);
  }

  function onKeyDown(event: KeyboardEvent) {
    if (event.key === "ArrowRight" || event.key === "ArrowDown") {
      event.preventDefault();
      step(1);
    } else if (event.key === "ArrowLeft" || event.key === "ArrowUp") {
      event.preventDefault();
      step(-1);
    }
  }

  return (
    <div className="view-selector">
      {showLabel && (
        <span id={labelId} className="view-selector__label">
          {label}
        </span>
      )}
      <div
        role="radiogroup"
        aria-label={showLabel ? undefined : label}
        aria-labelledby={showLabel ? labelId : undefined}
        className="view-selector__options"
        onKeyDown={onKeyDown}
      >
        {options.map((option, index) => (
          <button
            key={option.value}
            type="button"
            role="radio"
            aria-checked={option.value === value}
            tabIndex={index === tabbable ? 0 : -1}
            ref={(el) => {
              if (el) refs.current.set(option.value, el);
              else refs.current.delete(option.value);
            }}
            className="view-selector__option"
            onClick={() => select(option.value)}
          >
            {option.label}
          </button>
        ))}
      </div>
    </div>
  );
}
