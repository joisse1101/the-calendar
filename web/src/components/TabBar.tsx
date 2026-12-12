import type { MouseEvent, ReactNode } from "react";
import type { Route } from "../routing/useRoute";
import { CalendarIcon, ClockIcon } from "./icons";
import "./TabBar.css";

export interface TabBarProps {
  current: Route;
  onNavigate: (to: Route) => void;
}

const TABS: ReadonlyArray<{ route: Route; label: string; href: string; icon: ReactNode }> = [
  { route: "calendar", label: "Calendar", href: "/", icon: <CalendarIcon /> },
  { route: "changes", label: "Changes", href: "/changes", icon: <ClockIcon /> },
];

/** The phone tab bar: links to the two routes, with the current one marked. */
export function TabBar({ current, onNavigate }: TabBarProps) {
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
    </nav>
  );
}
