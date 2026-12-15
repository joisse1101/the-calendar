import { colourClassByName, initials } from "../lib/people";
import { useSessionNames } from "../session/SessionContext";
import "./EditorBadge.css";

export interface EditorBadgeProps {
  name: string;
  size?: "sm" | "md" | "lg";
}

/** A person's initials in a ring of their stored colour; the full name is what gets announced. */
export function EditorBadge({ name, size = "md" }: EditorBadgeProps) {
  const names = useSessionNames();
  return (
    <span className={`editor-badge editor-badge--${size} ${colourClassByName(name, names)}`} role="img" aria-label={name} title={name}>
      {initials(name)}
    </span>
  );
}
