import { useState } from "react";
import { applyTheme, resolveTheme, safeLocalStorage, saveTheme, type Theme } from "../theme/theme";
import { IconButton } from "./IconButton";
import { MoonIcon } from "./icons";
import { Switch } from "./Switch";

function useDarkMode(): { isDark: boolean; toggle: () => void } {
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

export function ThemeToggle() {
  const { isDark, toggle } = useDarkMode();
  return (
    <IconButton label="Dark mode" aria-pressed={isDark} onClick={toggle}>
      <MoonIcon />
    </IconButton>
  );
}

/** The dark mode control of the phone layout. */
export function ThemeSwitch() {
  const { isDark, toggle } = useDarkMode();
  return <Switch label="Dark" size="sm" checked={isDark} onChange={toggle} />;
}
