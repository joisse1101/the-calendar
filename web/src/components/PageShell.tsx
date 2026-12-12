import type { ReactNode } from "react";
import { CATEGORIES } from "./categories";
import { ThemeToggle } from "./ThemeToggle";
import "./PageShell.css";

export interface PageShellProps {
  title: string;
  children?: ReactNode;
}

export function Legend() {
  return (
    <ul className="legend" aria-label="Event categories">
      {CATEGORIES.map((category) => (
        <li key={category.id} className="legend__item">
          <span className={`legend__swatch legend__swatch--${category.id}`} aria-hidden="true" />
          <span className="legend__name">{category.label}</span>
        </li>
      ))}
    </ul>
  );
}

export function PageShell({ title, children }: PageShellProps) {
  return (
    <div className="page-shell">
      <header className="page-shell__header">
        <h1 className="page-shell__title">{title}</h1>
        {/* Placeholder: stays focusable (aria-disabled, not disabled) until the editor menu exists. */}
        <button type="button" className="editing-as" aria-disabled="true">
          Editing as: not available yet
        </button>
        <ThemeToggle />
      </header>
      <main className="page-shell__content">{children}</main>
      <Legend />
    </div>
  );
}
