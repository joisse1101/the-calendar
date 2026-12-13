import { NAME_MAX_LENGTH } from "@calendar/shared";
import { useId, useState, type FormEvent } from "react";
import { addName } from "../api/client";
import { ApiError } from "../api/errors";
import { Button, Switch } from "../components";
import { AdminDialog } from "./AdminDialog";
import { failureText } from "./failureText";

function errorText(error: unknown): string {
  if (error instanceof ApiError && error.code === "name_taken") return "That name already exists.";
  return failureText(error, "add the name");
}

export interface AddNameFormProps {
  onClose: () => void;
  onAdded: () => void;
}

/** The dialog that adds a name, with or without the admin right. */
export function AddNameForm({ onClose, onAdded }: AddNameFormProps) {
  const [name, setName] = useState("");
  const [isAdmin, setIsAdmin] = useState(false);
  const [error, setError] = useState<string | undefined>();
  const [isSaving, setIsSaving] = useState(false);
  const nameId = useId();

  async function add(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isSaving) return;
    const typed = name.trim();
    if (!typed) return setError("Type a name.");

    setError(undefined);
    setIsSaving(true);
    try {
      await addName({ name: typed, isAdmin });
      onAdded();
    } catch (failure: unknown) {
      setError(errorText(failure));
      setIsSaving(false);
    }
  }

  return (
    <AdminDialog title="Add new name" onClose={onClose}>
      <form className="event-form__form" noValidate onSubmit={add}>
        <div className="event-form__field">
          <label htmlFor={nameId} className="event-form__label">
            Name
          </label>
          <input
            id={nameId}
            className="event-form__input"
            type="text"
            placeholder="John Doe"
            autoComplete="off"
            maxLength={NAME_MAX_LENGTH}
            value={name}
            onChange={(e) => {
              setName(e.target.value);
              setError(undefined);
            }}
          />
        </div>
        <div className="event-form__switch">
          <Switch label="Admin" checked={isAdmin} onChange={setIsAdmin} />
        </div>
        {error && (
          <p role="alert" className="event-form__error">
            {error}
          </p>
        )}
        <div className="event-form__actions">
          <Button onClick={onClose}>Cancel</Button>
          <button type="submit" className="button button--primary" disabled={isSaving}>
            Add name
          </button>
        </div>
      </form>
    </AdminDialog>
  );
}
