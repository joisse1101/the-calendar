import { REPEAT_MAX } from "@calendar/shared";
import { useId, type ChangeEvent } from "react";
import {
  customFrom,
  DAY_NAMES,
  dayOfMonthOf,
  monthNameOf,
  nthName,
  ruleFrom,
  weekdayNameOf,
  type CustomRepeat,
  type RepeatChoice,
  type RepeatField,
  type RepeatValues,
} from "./repeatValues";

const CHOICES: ReadonlyArray<[RepeatChoice, string]> = [
  ["none", "Does not repeat"],
  ["day", "Every day"],
  ["week", "Every week"],
  ["month", "Every month"],
  ["year", "Every year"],
  ["custom", "Custom…"],
];

const UNITS: ReadonlyArray<CustomRepeat["unit"]> = ["day", "week", "month", "year"];

export interface RepeatFieldsProps {
  /** The first day, as a date input value. */
  date: string;
  repeat: RepeatChoice;
  custom: CustomRepeat;
  /** The number of the weekday in the month that "The second Saturday" is about. */
  nth: number;
  /** The rule in words, or empty when there is none to say. */
  summary: string;
  /** Id of each field's validation message, for the fields that have one. */
  errorIdOf: (field: RepeatField) => string | undefined;
  /** The message of each field that has one, shown under the fields. */
  messages: ReadonlyArray<{ field: RepeatField; text: string }>;
  onChange: (patch: Partial<RepeatValues>) => void;
}

/** The link from a field to its message, as the form's other fields have it. */
function linkOf(errorId: string | undefined) {
  return { "aria-describedby": errorId, "aria-invalid": Boolean(errorId) };
}

/** "Repeats", the custom box and the rule in words. */
export function RepeatFields({ date, repeat, custom, nth, summary, errorIdOf, messages, onChange }: RepeatFieldsProps) {
  const uid = useId();
  const change = (patch: Partial<CustomRepeat>) => onChange({ custom: { ...custom, ...patch } });
  const plural = Number(custom.every) === 1 ? "" : "s";

  function chooseRepeat(event: ChangeEvent<HTMLSelectElement>) {
    const choice = event.target.value as RepeatChoice;
    // Custom starts from the rule that was chosen, so that nothing the person set is lost.
    const seed = choice === "custom" && repeat !== "custom" ? { custom: customFrom(ruleFrom({ date, repeat, custom }), date) } : {};
    onChange({ repeat: choice, ...seed });
  }

  function toggleDay(day: number) {
    change({ days: custom.days.includes(day) ? custom.days.filter((picked) => picked !== day) : [...custom.days, day] });
  }

  return (
    <div className="event-form__repeat">
      <div className="event-form__field">
        <label htmlFor={`${uid}r`} className="event-form__label">
          Repeats
        </label>
        <select id={`${uid}r`} className="event-form__input" value={repeat} onChange={chooseRepeat}>
          {CHOICES.map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>
      </div>
      {repeat === "custom" && (
        <div className="event-form__repeatbox">
          <div className="event-form__inline">
            <label htmlFor={`${uid}n`} className="event-form__label">Repeat every</label>
            <input
              id={`${uid}n`}
              className="event-form__input event-form__input--short"
              type="number"
              min={1}
              max={REPEAT_MAX}
              value={custom.every}
              onChange={(e) => change({ every: e.target.value })}
              {...linkOf(errorIdOf("repeatEvery"))}
            />
            <select
              className="event-form__input event-form__input--auto"
              aria-label="Unit"
              value={custom.unit}
              onChange={(e) => change({ unit: e.target.value as CustomRepeat["unit"] })}
            >
              {UNITS.map((unit) => (
                <option key={unit} value={unit}>
                  {unit + plural}
                </option>
              ))}
            </select>
          </div>
          {custom.unit === "week" && (
            <fieldset className="event-form__bare" aria-describedby={errorIdOf("repeatDays")}>
              <legend>Repeats on</legend>
              <div className="event-form__weekpick">
                {DAY_NAMES.map((name, day) => (
                  <button
                    key={name}
                    type="button"
                    className="event-form__weekday"
                    aria-pressed={custom.days.includes(day)}
                    aria-label={name}
                    onClick={() => toggleDay(day)}
                  >
                    {name.slice(0, 2)}
                  </button>
                ))}
              </div>
            </fieldset>
          )}
          {custom.unit === "month" && date && (
            <div className="event-form__field">
              <label htmlFor={`${uid}m`} className="event-form__label">
                Repeats on
              </label>
              <select
                id={`${uid}m`}
                className="event-form__input"
                value={custom.monthBy}
                onChange={(e) => change({ monthBy: e.target.value as CustomRepeat["monthBy"] })}
              >
                <option value="date">Day {dayOfMonthOf(date)}</option>
                <option value="weekday">
                  The {nthName(nth)} {weekdayNameOf(date)}
                </option>
              </select>
            </div>
          )}
          {custom.unit === "year" && date && (
            <p className="event-form__summary">
              Repeats on {dayOfMonthOf(date)} {monthNameOf(date)}. Change the date above to move it.
            </p>
          )}
          <fieldset className="event-form__bare">
            <legend>Ends</legend>
            <div className="event-form__inline">
              <label className="event-form__radio">
                <input type="radio" name={`${uid}ends`} checked={custom.ends === "never"} onChange={() => change({ ends: "never" })} />
                Never
              </label>
            </div>
            <div className="event-form__inline">
              <label className="event-form__radio">
                <input type="radio" name={`${uid}ends`} checked={custom.ends === "date"} onChange={() => change({ ends: "date" })} />
                On date
              </label>
              <input
                className="event-form__input event-form__input--medium"
                type="date"
                aria-label="Repeat end date"
                value={custom.until}
                onChange={(e) => change({ until: e.target.value, ends: "date" })}
                {...linkOf(errorIdOf("repeatEnd"))}
              />
            </div>
            <div className="event-form__inline">
              <label className="event-form__radio">
                <input type="radio" name={`${uid}ends`} checked={custom.ends === "count"} onChange={() => change({ ends: "count" })} />
                After
              </label>
              <input
                className="event-form__input event-form__input--short"
                type="number"
                min={1}
                max={REPEAT_MAX}
                aria-label="Number of times"
                value={custom.count}
                onChange={(e) => change({ count: e.target.value, ends: "count" })}
                {...linkOf(errorIdOf("repeatCount"))}
              />
              <span>times</span>
            </div>
          </fieldset>
        </div>
      )}
      {/* The line keeps its height when it is empty, so that nothing below it moves. */}
      <p className="event-form__summary" aria-live="polite">
        {summary}
      </p>
      {messages.map(({ field, text }) => (
        <p key={field} id={errorIdOf(field)} className="event-form__error">
          {text}
        </p>
      ))}
    </div>
  );
}
