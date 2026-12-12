export type Theme = "light" | "dark";

export const THEME_KEY = "calendar-theme";

type StorageLike = Pick<Storage, "getItem" | "setItem">;
type MatchMediaLike = (query: string) => { matches: boolean };

/** Stored choice, else the device preference, else light. Never throws. */
export function resolveTheme(storage: StorageLike | undefined, matchMedia: MatchMediaLike | undefined): Theme {
  try {
    const stored = storage?.getItem(THEME_KEY);
    if (stored === "light" || stored === "dark") return stored;
  } catch {
    // storage blocked: fall through to the device preference
  }
  try {
    if (matchMedia?.("(prefers-color-scheme: dark)").matches) return "dark";
  } catch {
    // no usable preference: use light
  }
  return "light";
}

export function applyTheme(theme: Theme, root: HTMLElement = document.documentElement): void {
  root.setAttribute("data-theme", theme);
}

/** Stores the choice. Returns false, without throwing, when storage is unavailable. */
export function saveTheme(theme: Theme, storage: StorageLike | undefined): boolean {
  try {
    storage?.setItem(THEME_KEY, theme);
    return true;
  } catch {
    return false;
  }
}

/** Reads window.localStorage without throwing when access itself is blocked. */
export function safeLocalStorage(): Storage | undefined {
  try {
    return window.localStorage;
  } catch {
    return undefined;
  }
}
