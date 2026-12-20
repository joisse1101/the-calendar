import { useRef, useState } from "react";
import { EditorBadge } from "../components/EditorBadge";
import { ChevronDownIcon } from "../components/icons";
import { useSession } from "../session/SessionContext";
import { AccountMenu } from "./AccountMenu";
import { SettingsDialog } from "./SettingsDialog";
import "./ProfileControl.css";

export interface ProfileControlProps {
  /** Given on the calendar for an admin: the control then opens a menu with My Account and Admin. */
  onOpenAdmin?: () => void;
}

/** The header's "This device" pill: it opens the Settings dialog, through the account menu for an admin. */
export function ProfileControl({ onOpenAdmin }: ProfileControlProps) {
  const { name, isAdmin } = useSession();
  const buttonRef = useRef<HTMLButtonElement>(null);
  const [isMenuOpen, setMenuOpen] = useState(false);
  const [isDialogOpen, setDialogOpen] = useState(false);
  const hasMenu = isAdmin && onOpenAdmin !== undefined;

  return (
    <div className="profile-control">
      <button
        ref={buttonRef}
        type="button"
        className="profile-control__button"
        aria-expanded={hasMenu ? isMenuOpen : undefined}
        onClick={() => (hasMenu ? setMenuOpen(!isMenuOpen) : setDialogOpen(true))}
      >
        {/* The name is written beside the badge, so the badge is not announced again. */}
        <span aria-hidden="true">
          <EditorBadge name={name} size="md" />
        </span>
        <span className="profile-control__who">
          <small>This device</small>
          <strong>{name}</strong>
        </span>
        <span className="profile-control__sr">, settings</span>
        <ChevronDownIcon />
      </button>
      {hasMenu && isMenuOpen && (
        <AccountMenu
          placement="below"
          onClose={() => setMenuOpen(false)}
          onMyAccount={() => {
            setMenuOpen(false);
            setDialogOpen(true);
          }}
          onAdmin={() => {
            setMenuOpen(false);
            onOpenAdmin?.();
          }}
        />
      )}
      {isDialogOpen && <SettingsDialog onClose={() => setDialogOpen(false)} />}
    </div>
  );
}
