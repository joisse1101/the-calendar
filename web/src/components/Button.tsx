import type { ButtonHTMLAttributes } from "react";
import "./Button.css";

/** `primary` is the one main action of a view, `danger` a destructive action, `default` every other. */
export type ButtonVariant = "primary" | "default" | "danger";

export type ButtonProps = Omit<ButtonHTMLAttributes<HTMLButtonElement>, "type"> & { variant?: ButtonVariant };

export function Button({ className, variant = "default", ...rest }: ButtonProps) {
  const classes = ["button", variant === "default" ? undefined : `button--${variant}`, className];
  return <button type="button" className={classes.filter(Boolean).join(" ")} {...rest} />;
}
