import { NAME_MAX_LENGTH } from "@calendar/shared";
import { useId, useState, type FormEvent } from "react";
import { updateOwnProfile } from "../api/client";
import { ApiError } from "../api/errors";
import { useSession } from "../session/SessionContext";
import "./NameForm.css";

function failureText(error: unknown): string {
  if (error instanceof ApiError) {
    if (error.code === "name_taken") return "Someone else has that name.";
    if (error.code === "bad_request") return "That name is not valid.";
  }
  return "Could not save the name. Check the connection and try again.";
}

/** The field and button that rename this device's name. */
export function NameForm() {
  const session = useSession();
  const inputId = useId();
  const [draft, setDraft] = useState(session.name);
  const [error, setError] = useState<string>();
  const [note, setNote] = useState<string>();

  async function save(event: FormEvent) {
    event.preventDefault();
    const name = draft.trim();
    setNote(undefined);
    if (!name) {
      setError("Type a name.");
      return;
    }
    setError(undefined);
    try {
      session.update(await updateOwnProfile({ name }));
      setNote(`Saved. Your changes now show ${name}.`);
    } catch (caught) {
      setError(failureText(caught));
    }
  }

  return (
    <form className="name-form" noValidate onSubmit={save}>
      <div className="name-form__field">
        <label htmlFor={inputId} className="name-form__label">
          Your name
        </label>
        <input
          id={inputId}
          className="name-form__input"
          type="text"
          autoComplete="name"
          maxLength={NAME_MAX_LENGTH}
          value={draft}
          aria-invalid={error ? true : undefined}
          onChange={(event) => {
            setDraft(event.target.value);
            setError(undefined);
            setNote(undefined);
          }}
        />
      </div>
      {error && (
        <p role="alert" className="name-form__error">
          {error}
        </p>
      )}
      {note && (
        <p role="status" className="name-form__note">
          {note}
        </p>
      )}
      <p className="name-form__helper">Every change from this device is saved under this name.</p>
      <div className="name-form__actions">
        <button type="submit" className="button">
          Save name
        </button>
      </div>
    </form>
  );
}
