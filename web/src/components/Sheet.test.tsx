import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { describe, expect, test } from "vitest";
import { readComponentCss } from "./cssRules";
import { Sheet } from "./Sheet";

function Harness({ initialFocus }: { initialFocus?: "first" | "panel" }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button onClick={() => setOpen(true)}>Open</button>
      {open && (
        <Sheet title="Demo sheet" onClose={() => setOpen(false)} initialFocus={initialFocus}>
          <input aria-label="First" />
          <button>Last</button>
        </Sheet>
      )}
    </>
  );
}

describe("Sheet", () => {
  test("is a labelled modal dialog and moves focus inside on open", async () => {
    render(<Harness />);
    await userEvent.click(screen.getByRole("button", { name: "Open" }));
    const dialog = screen.getByRole("dialog", { name: "Demo sheet" });
    expect(dialog).toHaveAttribute("aria-modal", "true");
    expect(screen.getByLabelText("First")).toHaveFocus();
  });

  test("initialFocus panel focuses the panel, not an input, and Tab then reaches the first control", async () => {
    render(<Harness initialFocus="panel" />);
    await userEvent.click(screen.getByRole("button", { name: "Open" }));
    const dialog = screen.getByRole("dialog", { name: "Demo sheet" });
    expect(dialog).toHaveFocus();
    expect(screen.getByLabelText("First")).not.toHaveFocus();
    await userEvent.tab();
    expect(screen.getByRole("button", { name: "Close" })).toHaveFocus();
    await userEvent.tab({ shift: true });
    expect(screen.getByRole("button", { name: "Last" })).toHaveFocus();
  });

  test("Tab cycles inside the sheet in both directions", async () => {
    render(<Harness />);
    await userEvent.click(screen.getByRole("button", { name: "Open" }));
    await userEvent.tab();
    expect(screen.getByRole("button", { name: "Last" })).toHaveFocus();
    await userEvent.tab();
    expect(screen.getByRole("button", { name: "Close" })).toHaveFocus();
    await userEvent.tab();
    expect(screen.getByLabelText("First")).toHaveFocus();
    await userEvent.tab({ shift: true });
    expect(screen.getByRole("button", { name: "Close" })).toHaveFocus();
  });

  test("Escape closes and returns focus to the opener", async () => {
    render(<Harness />);
    const opener = screen.getByRole("button", { name: "Open" });
    await userEvent.click(opener);
    await userEvent.keyboard("{Escape}");
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(opener).toHaveFocus();
  });

  test("the close control closes and returns focus to the opener", async () => {
    render(<Harness />);
    const opener = screen.getByRole("button", { name: "Open" });
    await userEvent.click(opener);
    await userEvent.click(screen.getByRole("button", { name: "Close" }));
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(opener).toHaveFocus();
  });

  test("can leave out its Close button", () => {
    render(
      <Sheet title="Demo sheet" onClose={() => {}} hasCloseButton={false}>
        <button>Only</button>
      </Sheet>,
    );
    expect(screen.queryByRole("button", { name: "Close" })).toBeNull();
    expect(screen.getByRole("button", { name: "Only" })).toHaveFocus();
  });

  test("stops short of the top so the header shows behind the scrim, as the design draws it", () => {
    expect(readComponentCss("Sheet")).toMatch(/\.sheet__panel\s*\{[^}]*max-height:\s*92%;/);
  });
});
