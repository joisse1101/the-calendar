import type { ButtonHTMLAttributes } from "react";
import "./IconButton.css";

export type IconButtonProps = Omit<ButtonHTMLAttributes<HTMLButtonElement>, "type" | "aria-label"> & {
  /** The accessible name, since the button shows only an icon. */
  label: string;
};

/** A borderless square button that holds one icon. */
export function IconButton({ label, className, ...rest }: IconButtonProps) {
  return <button type="button" className={["icon-button", className].filter(Boolean).join(" ")} aria-label={label} {...rest} />;
}
