import type { ButtonHTMLAttributes } from "react";
import "./Button.css";

export type ButtonProps = Omit<ButtonHTMLAttributes<HTMLButtonElement>, "type">;

export function Button({ className, ...rest }: ButtonProps) {
  return <button type="button" className={className ? `button ${className}` : "button"} {...rest} />;
}
