import type { ReactNode } from "react";
import { useViewport } from "../hooks/useViewport";
import { IconButton } from "./IconButton";
import { ArrowLeftIcon, CalendarIcon, ChevronLeftIcon, ChevronRightIcon } from "./icons";
import { Button } from "./Button";
import { OfflineBanner } from "./OfflineBanner";
import "./PageShell.css";

/** The header's moves through time. */
export interface PeriodNavigation {
  onPrevious: () => void;
  onNext: () => void;
  onToday: () => void;
  /** What a step moves by, which Previous and Next then name: "day" gives "Previous day". */
  unit?: string;
}

export interface PageShellProps {
  /** The period shown; the page's h1. */
  title: string;
  /** Previous, Next and Today; left out where there is no period to move. */
  navigation?: PeriodNavigation;
  /** A phone screen opened from the calendar: a back arrow, named `label`, leads the header. */
  back?: { label: string; onBack: () => void };
  /** The view selector. */
  views?: ReactNode;
  /** The profile control; tablet and desktop only. */
  account?: ReactNode;
  /** The page's main action, last in the header. */
  action?: ReactNode;
  /** Shown beside the content on desktop and under it on tablet. */
  aside?: ReactNode;
  /** Given while the server cannot be reached: the header says so and a banner offers Retry. */
  offline?: { onRetry: () => void };
  children?: ReactNode;
}

function stepLabel(direction: "Previous" | "Next", unit: string | undefined): string {
  return unit ? `${direction} ${unit}` : direction;
}

export function PageShell({ title, navigation, back, views, account, action, aside, offline, children }: PageShellProps) {
  const isPhone = useViewport() === "phone";
  return (
    <div className="page-shell">
      <header className="page-shell__header">
        <div className="page-shell__brand">
          <CalendarIcon />
          <span>The Calendar</span>
        </div>
        <div className="page-shell__nav">
          {back && (
            <IconButton label={back.label} className="page-shell__back" onClick={back.onBack}>
              <ArrowLeftIcon />
            </IconButton>
          )}
          {navigation && (
            <>
              <IconButton label={stepLabel("Previous", navigation.unit)} onClick={navigation.onPrevious}>
                <ChevronLeftIcon />
              </IconButton>
              <IconButton label={stepLabel("Next", navigation.unit)} onClick={navigation.onNext}>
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
        {/* A phone has no profile control: its Settings tab leads to the same place. */}
        {!isPhone && account}
        {action}
      </header>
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
