import { render, screen } from "@testing-library/react";
import { describe, expect, test } from "vitest";
import { readComponentCss } from "./cssRules";
import { EditorBadge } from "./EditorBadge";

describe("EditorBadge", () => {
  test("shows the initial of a one-word name and announces the name", () => {
    render(<EditorBadge name="alice" />);
    expect(screen.getByText("A")).toBeVisible();
    expect(screen.getByRole("img", { name: "alice" })).toBeInTheDocument();
  });

  test("shows both initials and announces the full name, also as the tooltip", () => {
    render(<EditorBadge name="Alice Doe" />);
    const badge = screen.getByRole("img", { name: "Alice Doe" });
    expect(badge).toHaveTextContent("AD");
    expect(badge).toHaveAttribute("title", "Alice Doe");
  });

  test("gives one name the same ring colour wherever it shows, whatever the size", () => {
    render(
      <>
        <EditorBadge name="Bob Smith" size="lg" />
        <EditorBadge name="Bob Smith" size="sm" />
      </>,
    );
    for (const badge of screen.getAllByRole("img", { name: "Bob Smith" })) {
      expect(badge).toHaveClass("editor-badge--slot-1");
    }
  });

  test("is medium unless another size is asked for", () => {
    render(<EditorBadge name="Jane Doe" />);
    expect(screen.getByRole("img", { name: "Jane Doe" })).toHaveClass("editor-badge--md");
  });

  test("draws the ring from the editor colour tokens", () => {
    const css = readComponentCss("EditorBadge");
    for (let slot = 0; slot < 4; slot++) expect(css).toContain(`var(--editor-${slot})`);
    expect(css).toContain("var(--ring-colour)");
  });
});
