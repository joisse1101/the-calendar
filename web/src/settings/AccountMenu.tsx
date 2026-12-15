import { useEffect, useRef } from "react";
import { Button } from "../components/Button";
import "./AccountMenu.css";

export interface AccountMenuProps {
  /** Under the profile control (header) or fixed above the tab bar (phone). */
  placement: "below" | "above";
  onMyAccount: () => void;
  onAdmin: () => void;
  onClose: () => void;
}

/**
 * The admin's choice between their own settings and the admin page. Focus starts on the first
 * choice, Escape or a press outside closes it, and focus goes back to where it came from.
 */
export function AccountMenu({ placement, onMyAccount, onAdmin, onClose }: AccountMenuProps) {
  const menuRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef(onClose);
  closeRef.current = onClose;

  useEffect(() => {
    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    menuRef.current?.querySelector<HTMLElement>("button")?.focus();
    function onKeyDown(event: KeyboardEvent) {
      if (event.key !== "Escape") return;
      event.preventDefault();
      closeRef.current();
    }
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      opener?.focus();
    };
  }, []);

  return (
    <>
      <button type="button" className="account-menu__close" aria-label="Close menu" tabIndex={-1} onClick={onClose} />
      <div ref={menuRef} role="group" aria-label="Settings" className={`account-menu account-menu--${placement}`}>
        <Button className="account-menu__item" onClick={onMyAccount}>
          My Account
        </Button>
        <Button className="account-menu__item" onClick={onAdmin}>
          Admin
        </Button>
      </div>
    </>
  );
}
