import { CODE_INPUT_MAX_LENGTH, LABEL_MAX_LENGTH, type AdminName } from "@calendar/shared";
import { useId, useState, type FormEvent } from "react";
import { registerDevice } from "../api/client";
import { ApiError } from "../api/errors";
import { Button, ViewSelector } from "../components";
import { AdminDialog } from "./AdminDialog";
import { failureText } from "./failureText";

const NO_SUCH_CODE = "No device is showing that code. Check the screen and try again.";
const NO_LABEL = "Name the device, so you can find it later.";
const NO_NAME = "Pick who the device is registered to.";

function errorText(error: unknown): string {
  if (error instanceof ApiError) {
    if (error.code === "code_invalid") return NO_SUCH_CODE;
    // The page sends only what it checked, so the name was removed or disabled meanwhile.
    if (error.code === "bad_request") return NO_NAME;
    if (error.code === "code_attempts" && error.retryAfter !== undefined) {
      const minutes = Math.ceil(error.retryAfter / 60);
      return `Too many tries. Try again in ${minutes} ${minutes === 1 ? "minute" : "minutes"}.`;
    }
  }
  return failureText(error, "register the device");
}

export interface RegisterDeviceFormProps {
  names: AdminName[];
  onClose: () => void;
  /** Called with the text that says what was registered. */
  onRegistered: (message: string) => void;
  /** The names on screen are out of date. */
  onStale: () => void;
}

/** The dialog that registers the waiting device showing a code. */
export function RegisterDeviceForm({ names, onClose, onRegistered, onStale }: RegisterDeviceFormProps) {
  const [code, setCode] = useState("");
  const [label, setLabel] = useState("");
  const [nameId, setNameId] = useState("");
  const [error, setError] = useState<string | undefined>();
  const [isSaving, setIsSaving] = useState(false);
  const codeId = useId();
  const labelId = useId();
  const enabled = names.filter((name) => !name.isDisabled);

  async function register(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isSaving) return;
    const typedCode = code.replace(/[^a-z0-9]/gi, "");
    const typedLabel = label.trim();
    const owner = enabled.find((name) => String(name.id) === nameId);
    if (!typedCode) return setError(NO_SUCH_CODE);
    if (!typedLabel) return setError(NO_LABEL);
    if (!owner) return setError(NO_NAME);

    setError(undefined);
    setIsSaving(true);
    try {
      await registerDevice({ code: typedCode, label: typedLabel, nameId: owner.id });
      onRegistered(`${typedLabel} is registered to ${owner.name}.`);
    } catch (failure: unknown) {
      setError(errorText(failure));
      setIsSaving(false);
      if (failure instanceof ApiError && failure.code === "bad_request") onStale();
    }
  }

  function edit(set: (value: string) => void, value: string) {
    set(value);
    setError(undefined);
  }

  return (
    <AdminDialog title="Register a device" hasIntro onClose={onClose}>
      <form className="event-form__form" noValidate onSubmit={register}>
        <p className="admin-panel__lede">Open the calendar on the new device and type the code it shows.</p>
        <div className="event-form__field">
          <label htmlFor={codeId} className="event-form__label">
            Security code
          </label>
          <input
            id={codeId}
            className="event-form__input admin-code-field"
            type="text"
            placeholder="ABC-123"
            autoComplete="off"
            autoCapitalize="characters"
            spellCheck={false}
            maxLength={CODE_INPUT_MAX_LENGTH}
            value={code}
            onChange={(e) => edit(setCode, e.target.value)}
          />
        </div>
        <div className="event-form__field">
          <label htmlFor={labelId} className="event-form__label">
            Device name
          </label>
          <input
            id={labelId}
            className="event-form__input"
            type="text"
            placeholder="Kitchen tablet"
            maxLength={LABEL_MAX_LENGTH}
            value={label}
            onChange={(e) => edit(setLabel, e.target.value)}
          />
        </div>
        <div className="admin-name-pick">
          <ViewSelector
            label="Registered to"
            showLabel
            options={enabled.map((name) => ({ value: String(name.id), label: name.name }))}
            value={nameId}
            onChange={(value) => edit(setNameId, value)}
          />
        </div>
        {error && (
          <p role="alert" className="event-form__error">
            {error}
          </p>
        )}
        <div className="event-form__actions">
          <Button onClick={onClose}>Cancel</Button>
          <button type="submit" className="button button--primary" disabled={isSaving}>
            Register device
          </button>
        </div>
      </form>
    </AdminDialog>
  );
}
