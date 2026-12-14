import type { ReactNode } from "react";
import { useViewport } from "../hooks/useViewport";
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
  /** The device's name indicator. */
  account?: ReactNode;
  /** The page's main action, last in the header. */
  action?: ReactNode;
  /** Shown beside the content on desktop and under it on tablet. */
  aside?: ReactNode;
  /** Given while the server cannot be reached: the header says so and a banner offers Retry. */
  offline?: { onRetry: () => void };
  children?: ReactNode;
}

export function PageShell({ title, navigation, views, account, action, aside, offline, children }: PageShellProps) {
  const isPhone = useViewport() === "phone";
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
        {!isPhone && account}
        {/* A phone has its dark mode switch in the content, and the name as a strip below the header. */}
        {!isPhone && <ThemeToggle />}
        {action}
      </header>
      {isPhone && account}
      {offline && <OfflineBanner onRetry={offline.onRetry} />}
      <div className="page-shell__body">
        <main className="page-shell__content">
          {children}
        </main>
        {aside}
      </div>
    </div>
  );
}
