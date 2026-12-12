import { DEFAULT_EDITOR } from "@calendar/shared";

/**
 * Name sent as `editor` on every write. A placeholder until the editor picker
 * (change D) replaces this function; writes need no other edit.
 */
export function getEditorName(): string {
  return DEFAULT_EDITOR;
}
