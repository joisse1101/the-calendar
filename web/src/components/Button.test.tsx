import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, test, vi } from "vitest";
import { Button } from "./Button";
import { hasCoarseTarget, readComponentCss } from "./cssRules";

describe("Button", () => {
  test("runs its action once on click", async () => {
    const onClick = vi.fn();
    render(<Button onClick={onClick}>Save</Button>);
    await userEvent.click(screen.getByRole("button", { name: "Save" }));
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  test("runs its action once on Enter", async () => {
    const onClick = vi.fn();
    render(<Button onClick={onClick}>Save</Button>);
    await userEvent.tab();
    await userEvent.keyboard("{Enter}");
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  test("runs its action once on Space", async () => {
    const onClick = vi.fn();
    render(<Button onClick={onClick}>Save</Button>);
    await userEvent.tab();
    await userEvent.keyboard(" ");
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  test("does not run its action and is announced as disabled when disabled", async () => {
    const onClick = vi.fn();
    render(<Button onClick={onClick} disabled>Save</Button>);
    const button = screen.getByRole("button", { name: "Save" });
    await userEvent.click(button);
    expect(onClick).not.toHaveBeenCalled();
    expect(button).toBeDisabled();
  });

  test.each([
    [undefined, "button"],
    ["default", "button"],
    ["primary", "button button--primary"],
    ["danger", "button button--danger"],
  ] as const)("the %s variant gets the classes %s", (variant, classes) => {
    render(<Button variant={variant}>Save</Button>);
    expect(screen.getByRole("button", { name: "Save" }).className).toBe(classes);
  });

  test("fills only the primary variant and writes the danger variant as danger-coloured text", () => {
    const css = readComponentCss("Button");
    expect(css).toMatch(/^\.button \{[^}]*background: var\(--bg-surface\);/);
    expect(css).toMatch(/\.button--primary \{[^}]*background: var\(--brand-accent\);/);
    expect(css).toMatch(/\.button--danger \{\s*color: var\(--color-danger\);\s*background: transparent;/);
  });

  test("has a 44 px target rule under the coarse pointer and a focus ring", () => {
    const css = readComponentCss("Button");
    expect(hasCoarseTarget(css, ".button")).toBe(true);
    expect(css).toContain(".button:focus-visible");
    expect(css).toContain("var(--border-focus)");
  });
});
