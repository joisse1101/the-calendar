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

  test("has a 44 px target rule under the coarse pointer", () => {
    expect(hasCoarseTarget(readComponentCss("Switch"), ".switch")).toBe(true);
  });
});
