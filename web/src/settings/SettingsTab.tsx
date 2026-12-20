import { useState, type MouseEvent } from "react";
import { SettingsIcon } from "../components/icons";
import { AccountMenu } from "./AccountMenu";
import "../components/TabBar.css";

export interface SettingsTabProps {
  /** True while the Settings screen is shown. */
  isCurrent: boolean;
  /** An admin's tab opens the account menu; a member's is a link to the screen. */
  isAdmin: boolean;
  onOpenSettings: () => void;
  onOpenAdmin: () => void;
}

/** The phone tab bar's last tab. */
export function SettingsTab({ isCurrent, isAdmin, onOpenSettings, onOpenAdmin }: SettingsTabProps) {
  const [isMenuOpen, setMenuOpen] = useState(false);
  const current = isCurrent ? "page" : undefined;

  if (!isAdmin) {
    return (
      <a
        href="/settings"
        className="tab-bar__tab"
        aria-current={current}
        onClick={(event: MouseEvent) => {
          event.preventDefault();
          onOpenSettings();
        }}
      >
        <SettingsIcon />
        Settings
      </a>
    );
  }
  return (
    <>
      <button
        type="button"
        className="tab-bar__tab"
        aria-current={current}
        aria-expanded={isMenuOpen}
        onClick={() => setMenuOpen(!isMenuOpen)}
      >
        <SettingsIcon />
        Settings
      </button>
      {isMenuOpen && (
        <AccountMenu
          placement="above"
          onClose={() => setMenuOpen(false)}
          onMyAccount={() => {
            setMenuOpen(false);
            onOpenSettings();
          }}
          onAdmin={() => {
            setMenuOpen(false);
            onOpenAdmin();
          }}
        />
      )}
    </>
  );
}
