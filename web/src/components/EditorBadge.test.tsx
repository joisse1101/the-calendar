import { COLOUR_IDS } from "@calendar/shared";
import { render, screen } from "@testing-library/react";
import { describe, expect, test } from "vitest";
import { TEST_SESSION, TestSession } from "../test/session";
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

  test("colours a listed name by its stored colour, the same at every size", () => {
    render(
      <TestSession>
        <EditorBadge name="bob" size="lg" />
        <EditorBadge name="bob" size="sm" />
        <EditorBadge name="carol" />
      </TestSession>,
    );
    for (const badge of screen.getAllByRole("img", { name: "bob" })) {
      expect(badge).toHaveClass("person-purple");
    }
    expect(screen.getByRole("img", { name: "carol" })).toHaveClass("person-coral");
  });

  test("is neutral for a name with no colour or that is not listed", () => {
    const session = { ...TEST_SESSION, names: [{ id: 1, name: "alice", isDisabled: false, colour: null }] };
    render(
      <TestSession session={session}>
        <EditorBadge name="alice" />
        <EditorBadge name="testuser" />
      </TestSession>,
    );
    expect(screen.getByRole("img", { name: "alice" })).toHaveClass("person-none");
    expect(screen.getByRole("img", { name: "testuser" })).toHaveClass("person-none");
  });

  test("follows a colour change", () => {
    const withColour = (colour: "red" | "green") => ({
      ...TEST_SESSION,
      names: [{ id: 1, name: "alice", isDisabled: false, colour }],
    });
    const { rerender } = render(<TestSession session={withColour("red")}><EditorBadge name="alice" /></TestSession>);
    expect(screen.getByRole("img", { name: "alice" })).toHaveClass("person-red");
    rerender(<TestSession session={withColour("green")}><EditorBadge name="alice" /></TestSession>);
    expect(screen.getByRole("img", { name: "alice" })).toHaveClass("person-green");
    expect(screen.getByRole("img", { name: "alice" })).not.toHaveClass("person-red");
  });

  test("is medium unless another size is asked for", () => {
    render(<EditorBadge name="Jane Doe" />);
    expect(screen.getByRole("img", { name: "Jane Doe" })).toHaveClass("editor-badge--md");
  });

  test("draws the ring from the person colour tokens", () => {
    const css = readComponentCss("EditorBadge");
    for (const id of [...COLOUR_IDS, "none"]) expect(css).toContain(`var(--person-${id})`);
    expect(css).toContain("var(--ring-colour)");
  });
});
