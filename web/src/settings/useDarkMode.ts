import { useState } from "react";
import { applyTheme, resolveTheme, safeLocalStorage, saveTheme, type Theme } from "../theme/theme";

/** The page's theme as a dark flag and a toggle that applies and stores the other one. */
export function useDarkMode(): { isDark: boolean; toggle: () => void } {
  const [theme, setTheme] = useState<Theme>(() => {
    const current = document.documentElement.getAttribute("data-theme");
    if (current === "light" || current === "dark") return current;
    return resolveTheme(safeLocalStorage(), window.matchMedia?.bind(window));
  });

  function toggle() {
    const next: Theme = theme === "dark" ? "light" : "dark";
    applyTheme(next);
    saveTheme(next, safeLocalStorage());
    setTheme(next);
  }

  return { isDark: theme === "dark", toggle };
}
