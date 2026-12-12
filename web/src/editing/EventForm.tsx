import type { CalendarEvent } from "@calendar/shared";
import { useEffect, useId, useRef, useState, type FormEvent, type KeyboardEvent, type ReactNode, type SyntheticEvent } from "react";
import { createEvent, updateEvent } from "../api/client";
import { ApiError } from "../api/errors";
import { Button, CATEGORIES, EditorBadge, Sheet } from "../components";
import { useViewport } from "../hooks/useViewport";
import { isoToLocalInput } from "./localDateTime";
import { StaleMessage } from "./StaleMessage";
import { validateForm, type FormErrors, type FormValues } from "./validateForm";
import "./EventForm.css";

export type EventFormProps = {
  /** Called to close the form without saving (Cancel or Escape). */
  onClose: () => void;
  /** Called with the saved event after a successful create or edit. */
  onSaved: (event: CalendarEvent) => void;
} & (
  | { mode: "new"; /** The day the new event starts on. */ initialDate: Date }
  | {
      mode: "edit";
      /** The event as it was when the form was opened; its version is sent with the save. */
      event: CalendarEvent;
      /** When given, the form shows a Delete button that calls it with the event. */
      onDelete?: (event: CalendarEvent) => void;
      /** Name of the last editor, from the change log. The form shows it as an EditorBadge when given. */
      lastEditor?: string;
    }
);

type SaveFailure =
  | { kind: "stale"; current: CalendarEvent | undefined }
  | { kind: "rate-limited" }
  | { kind: "failed" };

const DEFAULT_START_HOUR = 9;
const DEFAULT_DURATION_HOURS = 1;

function valuesForNewEvent(date: Date): FormValues {
  const start = new Date(date.getFullYear(), date.getMonth(), date.getDate(), DEFAULT_START_HOUR);
  const end = new Date(date.getFullYear(), date.getMonth(), date.getDate(), DEFAULT_START_HOUR + DEFAULT_DURATION_HOURS);
  return {
    title: "",
    category: CATEGORIES[0].id,
    start: isoToLocalInput(start.toISOString()),
    end: isoToLocalInput(end.toISOString()),
    allDay: false,
  };
}

function valuesFromEvent(event: CalendarEvent): FormValues {
  return {
    title: event.title,
    category: event.category,
    start: isoToLocalInput(event.start),
    end: isoToLocalInput(event.end),
    allDay: event.allDay,
  };
}

function toFailure(error: unknown): SaveFailure {
  if (error instanceof ApiError && error.isConflict) return { kind: "stale", current: error.current };
  if (error instanceof ApiError && error.isRateLimited) return { kind: "rate-limited" };
  return { kind: "failed" };
}

interface FieldProps {
  label: string;
  error: string | undefined;
  control: (attributes: { id: string; "aria-describedby": string | undefined; "aria-invalid": boolean }) => ReactNode;
}

/** A visible label, the control and, when there is one, the error message linked to the control. */
function Field({ label, error, control }: FieldProps) {
  const id = useId();
  const errorId = `${id}-error`;
  return (
    <div className="event-form__field">
      <label htmlFor={id} className="event-form__label">
        {label}
      </label>
      {control({ id, "aria-describedby": error ? errorId : undefined, "aria-invalid": Boolean(error) })}
      {error && (
        <p id={errorId} className="event-form__error">
          {error}
        </p>
      )}
    </div>
  );
}

export function EventForm(props: EventFormProps) {
  const { onClose, onSaved } = props;
  const [values, setValues] = useState<FormValues>(() =>
    props.mode === "edit" ? valuesFromEvent(props.event) : valuesForNewEvent(props.initialDate),
  );
  const [base, setBase] = useState<CalendarEvent | undefined>(props.mode === "edit" ? props.event : undefined);
  const [errors, setErrors] = useState<FormErrors>({});
  const [failure, setFailure] = useState<SaveFailure | undefined>();
  const [isSaving, setIsSaving] = useState(false);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const isPhone = useViewport() === "phone";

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
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isSaving) return;
    const result = validateForm(values);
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
        ? await updateEvent(base.id, { ...result.fields, version: base.version })
        : await createEvent(result.fields);
      onSaved(saved);
    } catch (error: unknown) {
      setFailure(toFailure(error));
    } finally {
      setIsSaving(false);
    }
  }

  function reloadFromServer(current: CalendarEvent) {
    setBase(current);
    setValues(valuesFromEvent(current));
    setErrors({});
    setFailure(undefined);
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

  const serverCopy = failure?.kind === "stale" ? failure.current : undefined;
  const reloadAction = serverCopy ? () => reloadFromServer(serverCopy) : undefined;
  const knownCategory =CATEGORIES.some((category) => category.id === values.category);

  const heading = base ? "Edit event" : "New event";
  const body = (
    <>
      {props.mode === "edit" && props.lastEditor && (
        <p className="event-form__last-editor">
          Last edited by <EditorBadge name={props.lastEditor} />
        </p>
      )}
      <form className="event-form__form" noValidate onSubmit={save}>
        <Field
          label="Title"
          error={errors.title}
          control={(attributes) => (
            <input
              {...attributes}
              className="event-form__input"
              type="text"
              value={values.title}
              onChange={(e) => setField("title", e.target.value)}
            />
          )}
        />
        <Field
          label="Category"
          error={errors.category}
          control={(attributes) => (
            <select
              {...attributes}
              className="event-form__input"
              value={values.category}
              onChange={(e) => setField("category", e.target.value)}
            >
              {CATEGORIES.map((category) => (
                <option key={category.id} value={category.id}>
                  {category.label}
                </option>
              ))}
              {!knownCategory && <option value={values.category}>{values.category}</option>}
            </select>
          )}
        />
        <Field
          label="Start"
          error={errors.start}
          control={(attributes) => (
            <input
              {...attributes}
              className="event-form__input"
              type="datetime-local"
              value={values.start}
              onChange={(e) => setField("start", e.target.value)}
            />
          )}
        />
        <Field
          label="End"
          error={errors.end}
          control={(attributes) => (
            <input
              {...attributes}
              className="event-form__input"
              type="datetime-local"
              value={values.end}
              onChange={(e) => setField("end", e.target.value)}
            />
          )}
        />
        <Field
          label="All day"
          error={undefined}
          control={(attributes) => (
            <input
              {...attributes}
              className="event-form__input"
              type="checkbox"
              checked={values.allDay}
              onChange={(e) => setField("allDay", e.target.checked)}
            />
          )}
        />
        {failure?.kind === "stale" && <StaleMessage onReload={reloadAction} />}
        {failure?.kind === "rate-limited" && (
          <p role="alert" className="event-form__message">
            Too many requests. Try again shortly.
          </p>
        )}
        {failure?.kind === "failed" && (
          <p role="alert" className="event-form__message">
            Could not save the event. Try again.
          </p>
        )}
        <div className="event-form__actions">
          {props.mode === "edit" && props.onDelete && (
            <Button onClick={() => props.onDelete?.(base ?? props.event)}>Delete</Button>
          )}
          <Button onClick={onClose}>Cancel</Button>
          <button type="submit" className="button" disabled={isSaving}>
            {isSaving ? "Saving…" : "Save"}
          </button>
        </div>
      </form>
    </>
  );

  if (isPhone) {
    return (
      <Sheet title={heading} onClose={onClose}>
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
