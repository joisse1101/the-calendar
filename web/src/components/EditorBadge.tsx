import { colourSlot, initials } from "../lib/people";
import "./EditorBadge.css";

export interface EditorBadgeProps {
  name: string;
  size?: "sm" | "md" | "lg";
}

/** A person's initials in a ring of their colour; the full name is what gets announced. */
export function EditorBadge({ name, size = "md" }: EditorBadgeProps) {
  return (
    <span className={`editor-badge editor-badge--${size} editor-badge--slot-${colourSlot(name)}`} role="img" aria-label={name} title={name}>
      {initials(name)}
    </span>
  );
}
