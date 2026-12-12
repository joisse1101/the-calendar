import { useState } from "react";
import { applyTheme, resolveTheme, safeLocalStorage, saveTheme, type Theme } from "../theme/theme";
import { IconButton } from "./IconButton";
import { MoonIcon } from "./icons";

export function ThemeToggle() {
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

  return (
    <IconButton label="Dark mode" aria-pressed={theme === "dark"} onClick={toggle}>
      <MoonIcon />
    </IconButton>
  );
}
