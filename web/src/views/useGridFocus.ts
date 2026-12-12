import { useEffect, useRef, useState, type KeyboardEvent } from "react";

/**
 * Keyboard focus for a grid of days in rows of seven: one day is reachable by Tab and the
 * arrow, Home and End keys move from it. `keys` are the days shown, `dateKey` the chosen one.
 */
export function useGridFocus(keys: readonly string[], dateKey: string) {
  const [focusKey, setFocusKey] = useState(dateKey);
  const elements = useRef(new Map<string, HTMLElement>());

  useEffect(() => setFocusKey(dateKey), [dateKey]);

  const activeKey = keys.includes(focusKey) ? focusKey : dateKey;

  function registerDay(key: string) {
    return (element: HTMLElement | null) => {
      if (element) elements.current.set(key, element);
      else elements.current.delete(key);
    };
  }

  /** Moves focus for a movement key and returns true; other keys are left to the caller. */
  function moveByKey(event: KeyboardEvent, index: number): boolean {
    const rowStart = index - (index % 7);
    const targets: Record<string, number> = {
      ArrowLeft: index - 1,
      ArrowRight: index + 1,
      ArrowUp: index - 7,
      ArrowDown: index + 7,
      Home: rowStart,
      End: rowStart + 6,
    };
    if (!(event.key in targets)) return false;
    event.preventDefault();
    const key = keys[Math.min(Math.max(targets[event.key], 0), keys.length - 1)];
    setFocusKey(key);
    elements.current.get(key)?.focus();
    return true;
  }

  return { activeKey, setFocusKey, registerDay, moveByKey };
}
