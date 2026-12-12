import { EDITOR_MAX_LENGTH } from "@calendar/shared";
import { useEffect, useId, useRef, useState, useSyncExternalStore, type FormEvent, type KeyboardEvent } from "react";
import { Button, CheckIcon, ChevronDownIcon, EditorBadge, Sheet } from "../components";
import { useViewport } from "../hooks/useViewport";
import {
  getEditorName,
  isEditorNameTooLong,
  normalizeEditorName,
  setEditorName,
  subscribeEditorName,
} from "../lib/editor";
import { PEOPLE } from "../lib/people";
import "./EditorPicker.css";

const EMPTY_NAME_MESSAGE = "Enter a name.";
const TOO_LONG_MESSAGE = `Use at most ${EDITOR_MAX_LENGTH} characters.`;

function validate(raw: string): string | undefined {
  if (normalizeEditorName(raw) === "") return EMPTY_NAME_MESSAGE;
  if (isEditorNameTooLong(raw)) return TOO_LONG_MESSAGE;
  return undefined;
}

const MENU_LABEL = "Choose who is editing";

/** Elements that take focus from a press, so an outside press on one keeps its own focus. */
const PRESS_FOCUSABLE = "a[href], button, input, select, textarea, [tabindex]";

function isListed(name: string): boolean {
  return PEOPLE.some((person) => person.name === name);
}

/**
 * The "Editing as" control. Closed it shows the current name; open it lists the people and
 * offers a field for another name. The name is a label only and is never checked against anyone.
 */
export function EditorPicker() {
  const name = useSyncExternalStore(subscribeEditorName, getEditorName);
  const [isOpen, setIsOpen] = useState(false);
  const [draft, setDraft] = useState("");
  const [error, setError] = useState<string | undefined>();
  const rootRef = useRef<HTMLDivElement>(null);
  const toggleRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const isPhone = useViewport() === "phone";
  const menuId = useId();
  const errorId = useId();

  function open() {
    setDraft(isListed(name) ? "" : name);
    setError(undefined);
    setIsOpen(true);
  }

  function close() {
    setIsOpen(false);
    toggleRef.current?.focus();
  }

  function choose(chosen: string) {
    setEditorName(chosen);
    close();
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    const problem = validate(draft);
    if (problem) {
      setError(problem);
      return;
    }
    choose(draft);
  }

  function onKeyDown(event: KeyboardEvent) {
    if (event.key === "Escape") {
      event.stopPropagation();
      close();
    }
  }

  useEffect(() => {
    if (!isOpen) return;
    if (isPhone) return; // the sheet moves focus in and handles outside taps itself
    const menu = menuRef.current;
    (menu?.querySelector<HTMLElement>('[aria-pressed="true"]') ?? menu?.querySelector("input"))?.focus();
    function onPointerDown(event: MouseEvent) {
      const target = event.target as Element;
      if (rootRef.current?.contains(target)) return;
      setIsOpen(false);
      if (target.closest(PRESS_FOCUSABLE)) return;
      // Otherwise the press would drop focus on the page, so it goes back to the toggle.
      event.preventDefault();
      toggleRef.current?.focus();
    }
    document.addEventListener("mousedown", onPointerDown);
    return () => document.removeEventListener("mousedown", onPointerDown);
  }, [isOpen, isPhone]);

  /** The list and name form: a popover dialog on tablet and desktop, plain content inside the sheet on phone. */
  function renderMenu(popover: boolean) {
    return (
      <div
        id={menuId}
        ref={menuRef}
        className={popover ? "editor-picker__menu" : "editor-picker__sheet-menu"}
        role={popover ? "dialog" : undefined}
        aria-label={popover ? MENU_LABEL : undefined}
      >
        <p className="editor-picker__lede">Everything you change is saved under this name.</p>
        {PEOPLE.map((person) => (
          <button
            key={person.name}
            type="button"
            className="editor-picker__person"
            aria-pressed={person.name === name}
            onClick={() => choose(person.name)}
          >
            <span className="editor-picker__person-badge" aria-hidden="true">
              <EditorBadge name={person.name} />
            </span>
            <span className="editor-picker__person-name">{person.name}</span>
            <span className="editor-picker__tick" aria-hidden="true">
              <CheckIcon />
            </span>
          </button>
        ))}
        <form className="editor-picker__other" onSubmit={submit}>
          <label className="editor-picker__label" htmlFor={`${menuId}-name`}>
            Another name
          </label>
          <input
            id={`${menuId}-name`}
            className="editor-picker__input"
            type="text"
            value={draft}
            aria-invalid={error ? true : undefined}
            aria-describedby={error ? errorId : undefined}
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
          <button type="submit" className="button editor-picker__action">
            Use this name
          </button>
        </form>
      </div>
    );
  }

  return (
    <div className="editor-picker" ref={rootRef} onKeyDown={onKeyDown}>
      <button
        ref={toggleRef}
        type="button"
        className="editor-picker__toggle"
        aria-label={`Editing as ${name}`}
        aria-expanded={isOpen}
        aria-haspopup="dialog"
        aria-controls={isOpen ? menuId : undefined}
        onClick={isOpen ? close : open}
      >
        <span className="editor-picker__person-badge" aria-hidden="true">
          <EditorBadge name={name} size={isPhone ? "sm" : "md"} />
        </span>
        <span className="editor-picker__who">
          <small className="editor-picker__caption">Editing as</small>
          <strong className="editor-picker__current">{name}</strong>
        </span>
        <ChevronDownIcon />
      </button>
      {isOpen && isPhone && (
        <Sheet title="Who is editing?" onClose={close} hasCloseButton={false}>
          {renderMenu(false)}
          <Button className="editor-picker__cancel" onClick={close}>
            Cancel
          </Button>
        </Sheet>
      )}
      {isOpen && !isPhone && renderMenu(true)}
    </div>
  );
}
