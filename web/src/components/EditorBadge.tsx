import { colourSlot, initials } from "../lib/people";
import { useNames } from "../session/SessionContext";
import "./EditorBadge.css";

export interface EditorBadgeProps {
  name: string;
  size?: "sm" | "md" | "lg";
}

/** A person's initials in a ring of their colour; the full name is what gets announced. */
export function EditorBadge({ name, size = "md" }: EditorBadgeProps) {
  const names = useNames();
  return (
    <span className={`editor-badge editor-badge--${size} editor-badge--slot-${colourSlot(name, names)}`} role="img" aria-label={name} title={name}>
      {initials(name)}
    </span>
  );
}
