import type { CalendarEvent, ChangeLogEntry } from "@calendar/shared";
import { useEffect, useId, useRef, useState, type FormEvent, type KeyboardEvent, type ReactNode, type RefObject, type SyntheticEvent } from "react";
import { createEvent, getEvent, listChangeLog, updateEvent } from "../api/client";
import { ApiError } from "../api/errors";
import { Button, EditorBadge, PeoplePicker, Sheet, Switch } from "../components";
import { useViewport } from "../hooks/useViewport";
import { formatSelectedDay } from "../lib/calendarDates";
import { peopleText, withoutNewlyDisabled } from "../lib/eventPeople";
import { firstName } from "../lib/people";
import { useSession, useSessionNames } from "../session/SessionContext";
import { CHANGE_LIMIT } from "./ChangeList";
import { dateToInput, inputsToDate } from "./localDateTime";
import { seriesTargetOf } from "./seriesTargetOf";
import { StaleMessage } from "./StaleMessage";
import { DEFAULT_TIME, validateForm, whenValuesOf, type FormErrors, type FormValues } from "./validateForm";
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
      /** When given, the form shows a Delete button that calls it with the event. */
      onDelete?: (event: CalendarEvent) => void;
    }
);

type SaveFailure =
  | { kind: "stale"; change?: ChangeLogEntry; reloadFailed?: boolean }
  | { kind: "deleted" }
  | { kind: "names-changed" }
  | { kind: "rate-limited" }
  | { kind: "failed"; title: string };

function valuesForNewEvent(date: Date): FormValues {
  return { title: "", date: dateToInput(date), endDate: "", time: DEFAULT_TIME, endTime: "", allDay: false, people: [] };
}

function valuesFromEvent(event: CalendarEvent): FormValues {
  return { title: event.title, ...whenValuesOf(event), people: event.people };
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

/** The person's text in the words the page uses for dates, times and people. */
function EarlierText({ values }: { values: FormValues }) {
  const names = useSessionNames();
  return (
    <div role="group" aria-label="Your earlier text" className="event-form__earlier">
      <p className="event-form__earlier-heading">Your earlier text, for copying</p>
      <p className="event-form__earlier-line">Title: {values.title}</p>
      <p className="event-form__earlier-line">Date: {daysText(values)}</p>
      <p className="event-form__earlier-line">Time: {timesText(values)}</p>
      <p className="event-form__earlier-line">For: {peopleText(values.people, names)}</p>
    </div>
  );
}

/** The fields in the order their validation messages are listed. */
const FIELD_ORDER = ["title", "date", "endDate", "time", "endTime"] as const;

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
  const [earlierText, setEarlierText] = useState<FormValues | undefined>();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const errorIdBase = useId();
  const isPhone = useViewport() === "phone";
  const { name: editor, names, refresh } = useSession();
  // Worked out on each render, so that a session that answers later drops a name disabled since.
  const people = withoutNewlyDisabled(values.people, base?.people ?? [], names);
  const lastEditor = props.mode === "edit" ? props.lastEditor : undefined;

  useEffect(() => {
    const dialog = dialogRef.current; // null on phone, where the Sheet handles focus
    if (!dialog) return;
    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    if (!dialog.open) dialog.showModal();
    dialog.querySelector<HTMLElement>("input")?.focus();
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
        ? await updateEvent(base.id, { ...result.fields, ...seriesTargetOf(base), version: base.version })
        : await createEvent(result.fields);
      onSaved(saved);
    } catch (error: unknown) {
      const next = toFailure(error, result.fields.title);
      if (next.kind === "stale" && base) next.change = await newestChange(base.id);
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
      setEarlierText({ ...values, people });
      setBase(latest);
      setValues(valuesFromEvent(latest));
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
      {earlierText && <EarlierText values={earlierText} />}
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
            onClick={() => props.onDelete?.(base ?? props.event)}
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
      <Sheet title={heading} onClose={onClose} hasCloseButton={false} className="event-form__sheet">
        {body}
      </Sheet>
    );
  }

  return (
    <dialog
      ref={dialogRef}
      className="event-form"
      aria-labelledby={titleId}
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
