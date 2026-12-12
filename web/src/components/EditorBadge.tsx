import "./EditorBadge.css";

export interface EditorBadgeProps {
  name: string;
}

export function EditorBadge({ name }: EditorBadgeProps) {
  return <span className="editor-badge">{name}</span>;
}
