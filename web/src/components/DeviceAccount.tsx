import type { MouseEvent, ReactNode } from "react";
import { useViewport } from "../hooks/useViewport";
import { EditorBadge } from "./EditorBadge";
import "./Button.css";
import "./DeviceAccount.css";

export interface DeviceAccountProps {
  /** The name this device is registered to. */
  name: string;
  /** Adds the Admin link. */
  isAdmin: boolean;
  /** Left out on the admin page itself, which has no Admin link. */
  onOpenAdmin?: () => void;
  /** The dark mode switch, drawn in the phone strip only; wider screens have theirs in the header. */
  themeSwitch?: ReactNode;
}

/**
 * The fixed "This device" indicator, which nothing can change, with the Admin link for admins.
 * A phone shows it as a strip below the header, wider screens inside the header.
 */
export function DeviceAccount({ name, isAdmin, onOpenAdmin, themeSwitch }: DeviceAccountProps) {
  const isPhone = useViewport() === "phone";

  function openAdmin(event: MouseEvent) {
    event.preventDefault();
    onOpenAdmin?.();
  }

  const adminLink = isAdmin && onOpenAdmin && (
    <a href="/admin" className={isPhone ? "device-strip__admin" : "button device-account__admin"} onClick={openAdmin}>
      Admin
    </a>
  );
  // The name is written beside the badge, so the badge is not announced again.
  const badge = (
    <span className="device-account__badge" aria-hidden="true">
      <EditorBadge name={name} size={isPhone ? "sm" : "md"} />
    </span>
  );

  if (isPhone) {
    return (
      <div className="device-strip">
        {badge}
        <span className="device-strip__who">
          This device: <strong>{name}</strong>
        </span>
        {themeSwitch}
        {adminLink}
      </div>
    );
  }
  return (
    <>
      {adminLink}
      <div className="device-account">
        {badge}
        <span className="device-account__who">
          <small className="device-account__caption">This device</small>
          <strong>{name}</strong>
        </span>
      </div>
    </>
  );
}
