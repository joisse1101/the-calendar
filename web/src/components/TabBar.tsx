import type { MouseEvent, ReactNode } from "react";
import type { Route } from "../routing/useRoute";
import { SettingsTab } from "../settings/SettingsTab";
import { CalendarIcon, ClockIcon } from "./icons";
import "./TabBar.css";

export interface TabBarProps {
  current: Route;
  onNavigate: (to: Route) => void;
  /** An admin's Settings tab opens a menu instead of a page. */
  isAdmin: boolean;
  onOpenAdmin: () => void;
}

const TABS: ReadonlyArray<{ route: Route; label: string; href: string; icon: ReactNode }> = [
  { route: "calendar", label: "Calendar", href: "/", icon: <CalendarIcon /> },
  { route: "changes", label: "Changes", href: "/changes", icon: <ClockIcon /> },
];

/** The phone tab bar: the Calendar and Changes links and the Settings tab, with the current one marked. */
export function TabBar({ current, onNavigate, isAdmin, onOpenAdmin }: TabBarProps) {
  return (
    <nav aria-label="Main" className="tab-bar">
      {TABS.map((tab) => (
        <a
          key={tab.route}
          href={tab.href}
          className="tab-bar__tab"
          aria-current={tab.route === current ? "page" : undefined}
          onClick={(event: MouseEvent) => {
            event.preventDefault();
            onNavigate(tab.route);
          }}
        >
          {tab.icon}
          {tab.label}
        </a>
      ))}
      <SettingsTab
        isCurrent={current === "settings"}
        isAdmin={isAdmin}
        onOpenSettings={() => onNavigate("settings")}
        onOpenAdmin={onOpenAdmin}
      />
    </nav>
  );
}
