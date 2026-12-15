import { Switch } from "../components/Switch";
import { useDarkMode } from "./useDarkMode";

/** The one dark mode control: a switch that reports and changes the theme. */
export function AppearanceSwitch() {
  const { isDark, toggle } = useDarkMode();
  return <Switch label="Dark mode" checked={isDark} onChange={toggle} />;
}
