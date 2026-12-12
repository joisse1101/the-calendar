import type { ReactNode } from "react";
import { useViewport } from "../hooks/useViewport";
import { CATEGORIES } from "./categories";
import { IconButton } from "./IconButton";
import { CalendarIcon, ChevronLeftIcon, ChevronRightIcon } from "./icons";
import { Button } from "./Button";
import { OfflineBanner } from "./OfflineBanner";
import { ThemeToggle } from "./ThemeToggle";
import "./PageShell.css";

/** The header's moves through time. */
export interface PeriodNavigation {
  onPrevious: () => void;
  onNext: () => void;
  onToday: () => void;
}

export interface PageShellProps {
  /** The period shown; the page's h1. */
  title: string;
  /** Previous, Next and Today; left out where there is no period to move. */
  navigation?: PeriodNavigation;
  /** The view selector. */
  views?: ReactNode;
  /** The "Editing as" control. */
  editingAs?: ReactNode;
  /** The page's main action, last in the header. */
  action?: ReactNode;
  /** Shown beside the content on desktop and under it on tablet. */
  aside?: ReactNode;
  /** Given while the server cannot be reached: the header says so and a banner offers Retry. */
  offline?: { onRetry: () => void };
  /** Explains the category colours under the content; left out where no events are shown. */
  hasLegend?: boolean;
  children?: ReactNode;
}

export interface LegendProps {
  /** Also explains the ring on an editor badge. */
  ringNote?: boolean;
}

export function Legend({ ringNote = false }: LegendProps) {
  return (
    <ul className="legend" aria-label="Event categories">
      {CATEGORIES.map((category) => (
        <li key={category.id} className="legend__item">
          <span className={`legend__swatch legend__swatch--${category.id}`} aria-hidden="true" />
          <span className="legend__name">{category.label}</span>
        </li>
      ))}
      {ringNote && <li className="legend__item">Ring on a badge: who last changed it</li>}
    </ul>
  );
}

export function PageShell({ title, navigation, views, editingAs, action, aside, offline, hasLegend = true, children }: PageShellProps) {
  const isPhone = useViewport() === "phone";
  const editor = editingAs && <div className="page-shell__editing">{editingAs}</div>;
  return (
    <div className="page-shell">
      <header className="page-shell__header">
        <div className="page-shell__brand">
          <CalendarIcon />
          <span>The Calendar</span>
        </div>
        <div className="page-shell__nav">
          {navigation && (
            <>
              <IconButton label="Previous" onClick={navigation.onPrevious}>
                <ChevronLeftIcon />
              </IconButton>
              <IconButton label="Next" onClick={navigation.onNext}>
                <ChevronRightIcon />
              </IconButton>
            </>
          )}
          <h1 className="page-shell__title">{title}</h1>
          {navigation && <Button onClick={navigation.onToday}>Today</Button>}
        </div>
        <div className="page-shell__spacer" />
        {offline && <span className="page-shell__failed">Refresh failed</span>}
        {views}
        {!isPhone && editor}
        {/* A phone has its dark mode switch in the content, and "Editing as" as a strip below the header. */}
        {!isPhone && <ThemeToggle />}
        {action}
      </header>
      {isPhone && editor}
      {offline && <OfflineBanner onRetry={offline.onRetry} />}
      <div className="page-shell__body">
        <main className="page-shell__content">
          {children}
          {hasLegend && <Legend ringNote={!isPhone} />}
        </main>
        {aside}
      </div>
    </div>
  );
}
