import { EDITOR_MAX_LENGTH } from "@calendar/shared";
import { safeLocalStorage } from "../theme/theme";
import { DEFAULT_PERSON } from "./people";

export const EDITOR_NAME_KEY = "calendar-editor-name";

type StorageLike = Pick<Storage, "getItem" | "setItem">;

/** Holds the name when localStorage is blocked, so the choice lasts until the page closes. */
let memoryName: string | undefined;
const listeners = new Set<() => void>();

function readStored(storage: StorageLike | undefined): string | undefined {
  try {
    return storage?.getItem(EDITOR_NAME_KEY) ?? undefined;
  } catch {
    return undefined;
  }
}

/** Trims `raw`. Returns an empty string when nothing is left. */
export function normalizeEditorName(raw: string): string {
  return raw.trim();
}

/** True when the name, once trimmed, fits the 60 character limit. */
export function isEditorNameTooLong(raw: string): boolean {
  return normalizeEditorName(raw).length > EDITOR_MAX_LENGTH;
}

/**
 * Name sent as `editor` on every write: the stored name, else the in-memory name,
 * else the default person. Never throws.
 */
export function getEditorName(): string {
  const name = readStored(safeLocalStorage()) ?? memoryName;
  return name ? name : DEFAULT_PERSON;
}

/**
 * Remembers the trimmed name in localStorage, or in memory when storage is blocked.
 * Returns false and changes nothing when the name is empty or over 60 characters.
 */
export function setEditorName(raw: string): boolean {
  const name = normalizeEditorName(raw);
  if (name === "" || name.length > EDITOR_MAX_LENGTH) return false;
  memoryName = name;
  try {
    safeLocalStorage()?.setItem(EDITOR_NAME_KEY, name);
  } catch {
    // storage blocked or full: the in-memory copy keeps the name for this page
  }
  listeners.forEach((listener) => listener());
  return true;
}

/** For `useSyncExternalStore`: calls `listener` after every `setEditorName`. */
export function subscribeEditorName(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** Test helper: forgets the in-memory name. */
export function resetEditorNameMemory(): void {
  memoryName = undefined;
}
