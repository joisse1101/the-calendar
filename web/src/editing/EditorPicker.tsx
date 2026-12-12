import { EDITOR_MAX_LENGTH } from "@calendar/shared";
import { useEffect, useId, useRef, useState, useSyncExternalStore, type FormEvent, type KeyboardEvent } from "react";
import { Button } from "../components";
import {
  getEditorName,
  isEditorNameTooLong,
  normalizeEditorName,
  setEditorName,
  subscribeEditorName,
} from "../lib/editor";
import "./EditorPicker.css";

const EMPTY_NAME_MESSAGE = "Enter a name.";
const TOO_LONG_MESSAGE = `Use at most ${EDITOR_MAX_LENGTH} characters.`;

function validate(raw: string): string | undefined {
  if (normalizeEditorName(raw) === "") return EMPTY_NAME_MESSAGE;
  if (isEditorNameTooLong(raw)) return TOO_LONG_MESSAGE;
  return undefined;
}

/**
 * The "Editing as" control. Closed it shows the current name; open it offers a field
 * to enter a name. The name is a label only and is never checked against anyone.
 */
export function EditorPicker() {
  const name = useSyncExternalStore(subscribeEditorName, getEditorName);
  const [isOpen, setIsOpen] = useState(false);
  const [draft, setDraft] = useState("");
  const [error, setError] = useState<string | undefined>();
  const rootRef = useRef<HTMLDivElement>(null);
  const toggleRef = useRef<HTMLButtonElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const menuId = useId();
  const noteId = useId();
  const errorId = useId();

  function open() {
    setDraft(name);
    setError(undefined);
    setIsOpen(true);
  }

  function close() {
    setIsOpen(false);
    toggleRef.current?.focus();
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    const problem = validate(draft);
    if (problem) {
      setError(problem);
      return;
    }
    setEditorName(draft);
    close();
  }

  function onKeyDown(event: KeyboardEvent) {
    if (event.key === "Escape") {
      event.stopPropagation();
      close();
    }
  }

  useEffect(() => {
    if (!isOpen) return;
    inputRef.current?.focus();
    function onPointerDown(event: MouseEvent) {
      if (rootRef.current && !rootRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    }
    document.addEventListener("mousedown", onPointerDown);
    return () => document.removeEventListener("mousedown", onPointerDown);
  }, [isOpen]);

  return (
    <div className="editor-picker" ref={rootRef} onKeyDown={onKeyDown}>
      <button
        ref={toggleRef}
        type="button"
        className="button editor-picker__toggle"
        aria-expanded={isOpen}
        aria-haspopup="dialog"
        aria-controls={isOpen ? menuId : undefined}
        onClick={isOpen ? close : open}
      >
        Editing as: {name}
      </button>
      {isOpen && (
        <form id={menuId} className="editor-picker__menu" role="dialog" aria-label="Editing as" onSubmit={submit}>
          <label className="editor-picker__label" htmlFor={`${menuId}-name`}>
            Your name
          </label>
          <input
            id={`${menuId}-name`}
            ref={inputRef}
            className="editor-picker__input"
            type="text"
            value={draft}
            aria-invalid={error ? true : undefined}
            aria-describedby={error ? `${noteId} ${errorId}` : noteId}
            onChange={(event) => {
              setDraft(event.target.value);
              setError(undefined);
            }}
          />
          {error && (
            <p id={errorId} role="alert" className="editor-picker__error">
              {error}
            </p>
          )}
          <p id={noteId} className="editor-picker__note">
            This name is a label only. It shows who made a change but does not prove who someone is, and it never limits
            what anyone can do.
          </p>
          <div className="editor-picker__actions">
            <Button className="editor-picker__action" onClick={close}>
              Close
            </Button>
            <button type="submit" className="button editor-picker__action">
              Use this name
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
