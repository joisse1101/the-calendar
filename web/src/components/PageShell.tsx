import type { ReactNode } from "react";
import { useViewport } from "../hooks/useViewport";
import { CATEGORIES } from "./categories";
import { ThemeToggle } from "./ThemeToggle";
import "./PageShell.css";

export interface PageShellProps {
  title: string;
  /** The "Editing as" control, shown in the header. */
  editingAs?: ReactNode;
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

export function PageShell({ title, editingAs, children }: PageShellProps) {
  const isPhone = useViewport() === "phone";
  return (
    <div className="page-shell">
      <header className="page-shell__header">
        <h1 className="page-shell__title">{title}</h1>
        {editingAs}
        <ThemeToggle />
      </header>
      <main className="page-shell__content">{children}</main>
      <Legend ringNote={!isPhone} />
    </div>
  );
}
