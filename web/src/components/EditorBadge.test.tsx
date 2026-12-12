import { render, screen } from "@testing-library/react";
import { describe, expect, test } from "vitest";
import { EditorBadge } from "./EditorBadge";

describe("EditorBadge", () => {
  test("shows the editor name as text", () => {
    render(<EditorBadge name="alice" />);
    expect(screen.getByText("alice")).toBeInTheDocument();
    expect(screen.getByText("alice")).toBeVisible();
  });
});
