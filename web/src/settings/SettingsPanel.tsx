import { EditorBadge } from "../components/EditorBadge";
import { useSession } from "../session/SessionContext";
import { AppearanceSwitch } from "./AppearanceSwitch";
import { ColourPicker } from "./ColourPicker";
import { NameForm } from "./NameForm";
import "./SettingsPanel.css";

export interface SettingsPanelProps {
  /** Shows a plain "Admin" label beside an admin's name (the phone screen). */
  adminLabel?: boolean;
  /** The level of the section headings: 3 under a dialog heading, 2 on a screen of their own. */
  headingLevel?: 2 | 3;
}

/** The Profile, Your colour and Appearance sections, shared by the screen and the dialog. */
export function SettingsPanel({ adminLabel = false, headingLevel = 3 }: SettingsPanelProps) {
  const { name, isAdmin } = useSession();
  const Heading = `h${headingLevel}` as const;
  return (
    <div className="settings-panel">
      <section className="settings-panel__section" aria-labelledby="settings-profile">
        <Heading id="settings-profile" className="settings-panel__heading">
          Profile
        </Heading>
        <div className="settings-panel__account">
          <EditorBadge name={name} size="lg" />
          <span className="settings-panel__who">
            <small>This device</small>
            <strong>{name}</strong>
          </span>
          {adminLabel && isAdmin && <span className="settings-panel__tag">Admin</span>}
        </div>
        <NameForm />
      </section>
      <section className="settings-panel__section" aria-labelledby="settings-colour">
        <Heading id="settings-colour" className="settings-panel__heading">
          Your colour
        </Heading>
        <p className="settings-panel__helper">
          Your events, initials and badge use it. Crossed-out colours belong to someone else.
        </p>
        <ColourPicker labelledBy="settings-colour" />
      </section>
      <section className="settings-panel__section" aria-labelledby="settings-appearance">
        <Heading id="settings-appearance" className="settings-panel__heading">
          Appearance
        </Heading>
        <AppearanceSwitch />
      </section>
    </div>
  );
}
