import type { CalendarEvent, ChangeLogEntry, SeriesScope } from "@calendar/shared";
import { useEffect, useId, useRef, useState, type FormEvent, type KeyboardEvent, type ReactNode, type RefObject, type SyntheticEvent } from "react";
import { createEvent, getEvent, listChangeLog, updateEvent } from "../api/client";
import { ApiError } from "../api/errors";
import { Button, EditorBadge, PeoplePicker, Sheet, Switch, ViewSelector } from "../components";
import { useViewport } from "../hooks/useViewport";
import { formatSelectedDay } from "../lib/calendarDates";
import { describeRepeat } from "../lib/describeRepeat";
import { peopleText, withoutNewlyDisabled } from "../lib/eventPeople";
import { firstName } from "../lib/people";
import { useSession, useSessionNames } from "../session/SessionContext";
import { CHANGE_LIMIT } from "./ChangeList";
import { dateToInput, inputsToDate } from "./localDateTime";
import { RepeatFields } from "./RepeatFields";
import {
  customFrom,
  isDateInput,
  isOccurrence,
  END_MESSAGE,
  nthFor,
  endLimitOf,
  repeatErrorsOf,
  showsRepeatFields,
  summaryRule,
  type RepeatField,
  type RepeatValues,
} from "./repeatValues";
import { seriesTargetOf } from "./seriesTargetOf";
import { StaleMessage } from "./StaleMessage";
import {
  DEFAULT_TIME,
  repeatValuesFor,
  validateForm,
  whenValuesOf,
  type FormErrors,
  type FormValues,
} from "./validateForm";
import "./EventForm.css";

export type EventFormProps = {
  /** Called to close the form without saving (Cancel or Escape). */
  onClose: () => void;
  /** Called with the saved event after a successful create or edit. */
  onSaved: (event: CalendarEvent) => void;
  /** Called when a save finds that someone else changed or deleted the event, or a reload finds it deleted, so the view can refresh. The form stays open. */
  onOutdated?: () => void;
} & (
  | { mode: "new"; /** The day the new event starts on. */ initialDate: Date }
  | {
      mode: "edit";
      /** The event as it was when the form was opened; its version is sent with the save. */
      event: CalendarEvent;
      /** Who last changed the event, when the change log tells. */
      lastEditor?: string;
      /** When given, the form shows a Delete button that calls it with the event and the scope chosen. */
      onDelete?: (event: CalendarEvent, scope: SeriesScope) => void;
    }
);

type SaveFailure =
  | { kind: "stale"; change?: ChangeLogEntry; reloadFailed?: boolean }
  | { kind: "deleted" }
  | { kind: "names-changed" }
  | { kind: "repeat-refused" }
  | { kind: "rate-limited" }
  | { kind: "failed"; title: string };

const SCOPE_OPTIONS: ReadonlyArray<{ value: SeriesScope; label: string }> = [
  { value: "one", label: "This event" },
  { value: "following", label: "This and following" },
  { value: "all", label: "All events" },
];

const NO_REPEAT_TEXT = "Does not repeat";

const SCOPE_ONE_TEXT = "Only this date changes. Pick another choice above to change how it repeats.";

function valuesForNewEvent(date: Date): FormValues {
  const day = dateToInput(date);
  return {
    title: "",
    date: day,
    endDate: "",
    time: DEFAULT_TIME,
    endTime: "",
    allDay: false,
    people: [],
    repeat: "none",
    custom: customFrom(null, day),
    scope: "one",
  };
}

function valuesFromEvent(event: CalendarEvent): FormValues {
  return { title: event.title, ...whenValuesOf(event), people: event.people, ...repeatValuesFor(event) };
}

/**
 * The repeat rule in words as `values` say it: "" when there is none to say, undefined when the
 * repeat fields are hidden. `from` is the event the form opened on.
 */
function repeatSummary(values: FormValues, from: CalendarEvent | undefined): string | undefined {
  if (!showsRepeatFields(values.scope, from)) return undefined;
  if (!isDateInput(values.date) || Object.keys(repeatErrorsOf(values, endLimitOf(values.scope, from))).length > 0) return "";
  const opened = from && { date: whenValuesOf(from).date, repeat: from.repeat };
  const rule = summaryRule(values, opened);
  return rule ? describeRepeat(rule, values.date) : "";
}

/** `title` is what was being saved, so the message can name it. */
function toFailure(error: unknown, title: string): SaveFailure {
  if (error instanceof ApiError && error.isConflict) return { kind: "stale" };
  if (error instanceof ApiError && error.status === 404) return { kind: "deleted" };
  // The server refuses a list of people with a message that names the field.
  if (error instanceof ApiError && error.status === 400 && error.message.startsWith("people:")) {
    return { kind: "names-changed" };
  }
  if (error instanceof ApiError && error.isRateLimited) return { kind: "rate-limited" };
  // The server found that the rule gives no date once the series' own dates are counted.
  if (error instanceof ApiError && error.status === 400 && error.message.startsWith("repeat:")) {
    return { kind: "repeat-refused" };
  }
  return { kind: "failed", title };
}

/** Who last changed the event, or undefined when the change log cannot tell. */
async function newestChange(eventId: number): Promise<ChangeLogEntry | undefined> {
  try {
    const entries = await listChangeLog(CHANGE_LIMIT);
    return entries.find((entry) => entry.eventId === eventId);
  } catch {
    return undefined;
  }
}

function dayText(value: string): string {
  const day = inputsToDate(value);
  return day ? formatSelectedDay(day) : "none";
}

/** "Monday 4 March", with " to <end day>" for an all-day range. */
function daysText({ allDay, date, endDate }: FormValues): string {
  return allDay && endDate ? `${dayText(date)} to ${dayText(endDate)}` : dayText(date);
}

/** "All day", "09:00" or "09:00 to 10:00". */
function timesText({ allDay, time, endTime }: FormValues): string {
  if (allDay) return "All day";
  const start = time || "none";
  return endTime ? `${start} to ${endTime}` : start;
}

/** What the person had typed before a reload; `repeat` is its rule in words, when that differs from the saved one. */
interface Earlier {
  values: FormValues;
  repeat?: string;
}

/** The person's text in the words the page uses for dates, times, repeats and people. */
function EarlierText({ values, repeat }: Earlier) {
  const names = useSessionNames();
  return (
    <div role="group" aria-label="Your earlier text" className="event-form__earlier">
      <p className="event-form__earlier-heading">Your earlier text, for copying</p>
      <p className="event-form__earlier-line">Title: {values.title}</p>
      <p className="event-form__earlier-line">Date: {daysText(values)}</p>
      <p className="event-form__earlier-line">Time: {timesText(values)}</p>
      {repeat !== undefined && <p className="event-form__earlier-line">Repeats: {repeat}</p>}
      <p className="event-form__earlier-line">For: {peopleText(values.people, names)}</p>
    </div>
  );
}

/** The fields in the order their validation messages are listed. */
const FIELD_ORDER = ["title", "date", "endDate", "time", "endTime"] as const;

/** The repeat fields' messages, in the order the fields come. */
const REPEAT_FIELD_ORDER: readonly RepeatField[] = ["repeatEvery", "repeatDays", "repeatEnd", "repeatCount"];

interface ControlAttributes {
  id: string;
  ref: RefObject<HTMLInputElement | null>;
  "aria-describedby": string | undefined;
  "aria-invalid": boolean;
}

interface FieldProps {
  label: string;
  /** Id of the field's validation message, when it has one. */
  errorId: string | undefined;
  /** Marks the field optional and gives it a "Clear" button, for a field whose value can be empty. */
  clear?: { name: string; isEmpty: boolean; onClear: () => void };
  control: (attributes: ControlAttributes) => ReactNode;
}

/** A visible label and the control, linked to the field's error message when there is one. */
function Field({ label, errorId, clear, control }: FieldProps) {
  const id = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const labelElement = (
    <label htmlFor={id} className="event-form__label">
      {label}
      {clear && <span className="event-form__optional"> (optional)</span>}
    </label>
  );

  // The button hides once the field is empty, so focus moves to the field.
  function clearField() {
    clear?.onClear();
    inputRef.current?.focus();
  }

  return (
    <div className="event-form__field">
      {clear ? (
        // The button keeps its place while the field is empty, so that nothing moves.
        <div className="event-form__labelrow">
          {labelElement}
          <button
            type="button"
            className={clear.isEmpty ? "event-form__clear event-form__clear--empty" : "event-form__clear"}
            aria-label={clear.name}
            onClick={clearField}
          >
            Clear
          </button>
        </div>
      ) : (
        labelElement
      )}
      {control({ id, ref: inputRef, "aria-describedby": errorId, "aria-invalid": Boolean(errorId) })}
    </div>
  );
}

export function EventForm(props: EventFormProps) {
  const { onClose, onSaved, onOutdated } = props;
  const [values, setValues] = useState<FormValues>(() =>
    props.mode === "edit" ? valuesFromEvent(props.event) : valuesForNewEvent(props.initialDate),
  );
  const [base, setBase] = useState<CalendarEvent | undefined>(props.mode === "edit" ? props.event : undefined);
  const [errors, setErrors] = useState<FormErrors>({});
  const [failure, setFailure] = useState<SaveFailure | undefined>();
  const [isSaving, setIsSaving] = useState(false);
  const [isReloading, setIsReloading] = useState(false);
  // The person's text from before "Reload their version", kept read-only for copying until the form closes.
  const [earlierText, setEarlierText] = useState<Earlier | undefined>();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const errorIdBase = useId();
  const isPhone = useViewport() === "phone";
  const { name: editor, names, refresh } = useSession();
  // Worked out on each render, so that a session that answers later drops a name disabled since.
  const people = withoutNewlyDisabled(values.people, base?.people ?? [], names);
  const openedDate = base ? whenValuesOf(base).date : undefined;
  const isShown = showsRepeatFields(values.scope, base);
  const summary = repeatSummary(values, base) ?? "";
  const repeatMessages = REPEAT_FIELD_ORDER.flatMap((field) => {
    const text = errors[field];
    return text ? [{ field, text }] : [];
  });
  const isNew = props.mode === "new";
  const lastEditor = props.mode === "edit" ? props.lastEditor : undefined;

  useEffect(() => {
    const dialog = dialogRef.current; // null on phone, where the Sheet handles focus
    if (!dialog) return;
    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    if (!dialog.open) dialog.showModal();
    // An existing event is opened to be read, so no input takes focus and no touch keyboard covers it.
    if (isNew) dialog.querySelector<HTMLElement>("input")?.focus();
    else dialog.focus();
    return () => {
      if (dialog.open) dialog.close();
      // The native dialog restores focus in browsers; this keeps it true where it does not (jsdom).
      opener?.focus();
    };
  }, []);

  function setField<K extends keyof FormValues>(field: K, value: FormValues[K]) {
    setValues((previous) => ({ ...previous, [field]: value }));
    setErrors({});
  }

  function setRepeat(patch: Partial<RepeatValues>) {
    setValues((previous) => ({ ...previous, ...patch }));
    setErrors({});
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isSaving) return;
    const result = validateForm({ ...values, people }, base);
    if (!result.ok) {
      setErrors(result.errors);
      setFailure(undefined);
      return;
    }
    setErrors({});
    setFailure(undefined);
    setIsSaving(true);
    try {
      const saved = base
        ? await updateEvent(base.id, { ...result.fields, ...seriesTargetOf(base, values.scope), version: base.version })
        : await createEvent(result.fields);
      onSaved(saved);
    } catch (error: unknown) {
      const next = toFailure(error, result.fields.title);
      if (next.kind === "stale" && base) next.change = await newestChange(base.id);
      if (next.kind === "repeat-refused") setErrors({ repeatEnd: END_MESSAGE });
      setFailure(next);
      if (next.kind === "names-changed") refresh();
      if (next.kind === "stale" || next.kind === "deleted") onOutdated?.();
    } finally {
      setIsSaving(false);
    }
  }

  /** Fetches the latest saved event, shows it in the form and keeps the person's text beside it. */
  async function reloadTheirVersion() {
    if (!base || isReloading) return;
    setIsReloading(true);
    try {
      const latest = await getEvent(base.id, base.occurrenceDate ?? undefined);
      const reloaded = valuesFromEvent(latest);
      const earlier = repeatSummary({ ...values, people }, base);
      // The saved rule in words is what the earlier one is compared with, whichever scope is chosen.
      const saved = repeatSummary({ ...reloaded, scope: "all" }, latest) ?? "";
      const isDifferent = earlier !== undefined && earlier !== saved;
      setEarlierText({ values: { ...values, people }, repeat: isDifferent ? earlier || NO_REPEAT_TEXT : undefined });
      setBase(latest);
      setValues(reloaded);
      setErrors({});
      setFailure(undefined);
    } catch (error: unknown) {
      if (error instanceof ApiError && error.status === 404) {
        setFailure({ kind: "deleted" });
        onOutdated?.();
      } else {
        setFailure((previous) => ({
          kind: "stale",
          change: previous?.kind === "stale" ? previous.change : undefined,
          reloadFailed: true,
        }));
      }
    } finally {
      setIsReloading(false);
    }
  }

  function onKeyDown(event: KeyboardEvent<HTMLDialogElement>) {
    if (event.key !== "Escape") return;
    event.preventDefault();
    onClose();
  }

  // The native cancel event is the browser's Escape; route it to the same close action.
  function onNativeCancel(event: SyntheticEvent<HTMLDialogElement>) {
    event.preventDefault();
    onClose();
  }

  function errorIdOf(field: keyof FormErrors): string | undefined {
    return errors[field] ? `${errorIdBase}-${field}` : undefined;
  }

  const isDeleted = failure?.kind === "deleted";
  const isClash = failure?.kind === "stale";
  const heading = base ? "Edit event" : "New event";
  const body = (
    <form className="event-form__form" noValidate onSubmit={save}>
      <div className="event-form__saving-as">
        <EditorBadge name={editor} size="sm" />
        <span>
          Saving as <strong>{editor}</strong>
        </span>
        {lastEditor && <span className="event-form__last-by">Last changed by {firstName(lastEditor)}</span>}
      </div>
      {isOccurrence(base) && (
        <ViewSelector
          label="This event repeats. Change or delete"
          showLabel
          value={values.scope}
          onChange={(scope) => setField("scope", scope)}
          options={SCOPE_OPTIONS}
        />
      )}
      <Field
        label="Title"
        errorId={errorIdOf("title")}
        control={(attributes) => (
          <input
            {...attributes}
            className="event-form__input"
            type="text"
            placeholder="Family dinner"
            value={values.title}
            onChange={(e) => setField("title", e.target.value)}
          />
        )}
      />
      <div className="event-form__switch">
        <Switch label="All day" checked={values.allDay} onChange={(checked) => setField("allDay", checked)} />
      </div>
      <div className="event-form__when">
        <Field
          key="date"
          label={values.allDay ? "Start date" : "Date"}
          errorId={errorIdOf("date")}
          control={(attributes) => (
            <input
              {...attributes}
              className="event-form__input"
              type="date"
              value={values.date}
              onChange={(e) => setField("date", e.target.value)}
            />
          )}
        />
        {values.allDay ? (
          <Field
            key="endDate"
            label="End date"
            errorId={errorIdOf("endDate")}
            clear={{ name: "Clear end date", isEmpty: !values.endDate, onClear: () => setField("endDate", "") }}
            control={(attributes) => (
              <input
                {...attributes}
                className="event-form__input"
                type="date"
                min={values.date || undefined}
                value={values.endDate}
                onChange={(e) => setField("endDate", e.target.value)}
              />
            )}
          />
        ) : (
          <>
            <Field
              key="time"
              label="Starts"
              errorId={errorIdOf("time")}
              control={(attributes) => (
                <input
                  {...attributes}
                  className="event-form__input"
                  type="time"
                  value={values.time}
                  onChange={(e) => setField("time", e.target.value)}
                />
              )}
            />
            <Field
              key="endTime"
              label="Ends"
              errorId={errorIdOf("endTime")}
              clear={{ name: "Clear end time", isEmpty: !values.endTime, onClear: () => setField("endTime", "") }}
              control={(attributes) => (
                <input
                  {...attributes}
                  className="event-form__input"
                  type="time"
                  value={values.endTime}
                  onChange={(e) => setField("endTime", e.target.value)}
                />
              )}
            />
          </>
        )}
      </div>
      {FIELD_ORDER.filter((field) => errors[field]).map((field) => (
        <p key={field} id={errorIdOf(field)} className="event-form__error">
          {errors[field]}
        </p>
      ))}
      {isShown ? (
        <RepeatFields
          date={values.date}
          repeat={values.repeat}
          custom={values.custom}
          nth={nthFor(values.date, openedDate, base?.repeat)}
          summary={summary}
          errorIdOf={errorIdOf}
          messages={repeatMessages}
          onChange={setRepeat}
        />
      ) : (
        <p className="event-form__summary">{SCOPE_ONE_TEXT}</p>
      )}
      <PeoplePicker
        label="Who is it for"
        value={people}
        onChange={(chosen) => setField("people", chosen)}
        alsoOffered={base?.people}
        isStacked
      />
      {failure?.kind === "stale" && (
        <StaleMessage
          kind="changed"
          change={failure.change}
          onReload={reloadTheirVersion}
          isReloading={isReloading}
          reloadFailed={failure.reloadFailed}
        />
      )}
      {isDeleted && <StaleMessage kind="deleted" />}
      {earlierText && <EarlierText {...earlierText} />}
      {failure?.kind === "names-changed" && (
        <p role="alert" className="event-form__error">
          The list of names changed. Check who this is for and save again.
        </p>
      )}
      {failure?.kind === "rate-limited" && (
        <p role="alert" className="event-form__error">
          Too many requests. Try again shortly.
        </p>
      )}
      {failure?.kind === "failed" && (
        <p role="alert" className="event-form__error">
          Couldn't save "{failure.title}". Check your connection and try again.
        </p>
      )}
      <div className="event-form__actions">
        {props.mode === "edit" && props.onDelete && (
          <Button
            variant="danger"
            className="event-form__delete"
            disabled={isDeleted}
            onClick={() => props.onDelete?.(base ?? props.event, values.scope)}
          >
            {isPhone ? "Delete" : "Delete event"}
          </Button>
        )}
        <Button onClick={onClose}>Cancel</Button>
        {/* Reloading is the main action while there is a clash. */}
        <button type="submit" className={isClash ? "button" : "button button--primary"} disabled={isSaving || isDeleted}>
          {isSaving ? "Saving…" : "Save event"}
        </button>
      </div>
    </form>
  );

  if (isPhone) {
    return (
      <Sheet title={heading} onClose={onClose} hasCloseButton={false} className="event-form__sheet" initialFocus={isNew ? "first" : "panel"}>
        {body}
      </Sheet>
    );
  }

  return (
    <dialog
      ref={dialogRef}
      className="event-form"
      aria-labelledby={titleId}
      tabIndex={-1}
      onKeyDown={onKeyDown}
      onCancel={onNativeCancel}
    >
      <h2 id={titleId} className="event-form__title">
        {heading}
      </h2>
      {body}
    </dialog>
  );
}
