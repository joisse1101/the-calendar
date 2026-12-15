import { useSession } from "../session/SessionContext";
import { SettingsPanel } from "./SettingsPanel";
import "./SettingsScreen.css";

/** The phone's Settings page: the same three sections as the dialog, each in its own card. */
export function SettingsScreen() {
  const { isAdmin } = useSession();
  return (
    <div className="settings-screen">
      <SettingsPanel adminLabel={isAdmin} headingLevel={2} />
    </div>
  );
}
