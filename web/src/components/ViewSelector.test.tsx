import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { describe, expect, test, vi } from "vitest";
import { hasCoarseTarget, readComponentCss } from "./cssRules";
import { ViewSelector, type View } from "./ViewSelector";

function Harness({ onChange }: { onChange?: (v: View) => void }) {
  const [view, setView] = useState<View>("month");
  return (
    <ViewSelector
      value={view}
      onChange={(v) => {
        setView(v);
        onChange?.(v);
      }}
    />
  );
}

describe("ViewSelector", () => {
  test("lists Month, Week and Day with only the current one selected", () => {
    render(<Harness />);
    expect(screen.getAllByRole("radio").map((r) => r.textContent)).toEqual(["Month", "Week", "Day"]);
    expect(screen.getByRole("radio", { name: "Month" })).toBeChecked();
  });

  test("selecting Week selects only Week, announces it as checked and reports the change", async () => {
    const onChange = vi.fn();
    render(<Harness onChange={onChange} />);
    await userEvent.click(screen.getByRole("radio", { name: "Week" }));
    expect(screen.getByRole("radio", { name: "Week" })).toHaveAttribute("aria-checked", "true");
    expect(screen.getByRole("radio", { name: "Month" })).toHaveAttribute("aria-checked", "false");
    expect(screen.getByRole("radio", { name: "Day" })).toHaveAttribute("aria-checked", "false");
    expect(onChange).toHaveBeenCalledWith("week");
  });

  test("arrow keys move the selection and wrap around", async () => {
    render(<Harness />);
    await userEvent.tab();
    await userEvent.keyboard("{ArrowRight}");
    expect(screen.getByRole("radio", { name: "Week" })).toBeChecked();
    expect(screen.getByRole("radio", { name: "Week" })).toHaveFocus();
    await userEvent.keyboard("{ArrowLeft}{ArrowLeft}");
    expect(screen.getByRole("radio", { name: "Day" })).toBeChecked();
  });

  test("only the selected option is in the tab order", () => {
    render(<Harness />);
    expect(screen.getByRole("radio", { name: "Month" })).toHaveAttribute("tabindex", "0");
    expect(screen.getByRole("radio", { name: "Week" })).toHaveAttribute("tabindex", "-1");
  });

  test("has a 44 px target rule under the coarse pointer", () => {
    expect(hasCoarseTarget(readComponentCss("ViewSelector"), ".view-selector__option")).toBe(true);
  });
});
