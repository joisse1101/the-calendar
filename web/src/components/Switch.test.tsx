import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { describe, expect, test } from "vitest";
import { hasCoarseTarget, readComponentCss } from "./cssRules";
import { Switch } from "./Switch";

function Harness() {
  const [on, setOn] = useState(false);
  return <Switch label="Notifications" checked={on} onChange={setOn} />;
}

describe("Switch", () => {
  test("turns on with Space and is announced as on", async () => {
    render(<Harness />);
    const sw = screen.getByRole("switch", { name: /Notifications/ });
    expect(sw).not.toBeChecked();
    await userEvent.tab();
    await userEvent.keyboard(" ");
    expect(sw).toBeChecked();
    expect(sw).toHaveAttribute("aria-checked", "true");
  });

  test("toggles back off on click", async () => {
    render(<Harness />);
    const sw = screen.getByRole("switch", { name: /Notifications/ });
    await userEvent.click(sw);
    await userEvent.click(sw);
    expect(sw).not.toBeChecked();
  });

  test("is drawn as a track with a thumb and no checkbox, in medium or small size", () => {
    const { container, rerender } = render(<Switch label="Dark" checked={false} onChange={() => {}} />);
    const sw = screen.getByRole("switch", { name: "Dark" });
    expect(container.querySelector(".switch__track .switch__thumb")).not.toBeNull();
    expect(container.querySelector("input")).toBeNull();
    expect(sw).toHaveClass("switch--md");

    rerender(<Switch label="Dark" size="sm" checked={false} onChange={() => {}} />);
    expect(sw).toHaveClass("switch--sm");
  });

  test("keeps the whole row at least the tap height at any pointer", () => {
    expect(readComponentCss("Switch")).toMatch(/\.switch\s*\{[^}]*min-height:\s*var\(--tap\);/);
  });

  test("has a 44 px target rule under the coarse pointer", () => {
    expect(hasCoarseTarget(readComponentCss("Switch"), ".switch")).toBe(true);
  });
});
