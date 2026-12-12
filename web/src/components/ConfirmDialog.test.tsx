import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { afterEach, beforeAll, describe, expect, test, vi } from "vitest";
import { ConfirmDialog } from "./ConfirmDialog";
import { hasCoarseTarget, readComponentCss } from "./cssRules";

// jsdom does not implement the modal methods of <dialog>, so stub them.
beforeAll(() => {
  HTMLDialogElement.prototype.showModal = function showModal(this: HTMLDialogElement) {
    this.setAttribute("open", "");
  };
  HTMLDialogElement.prototype.close = function close(this: HTMLDialogElement) {
    this.removeAttribute("open");
  };
});
afterEach(() => vi.restoreAllMocks());

function Harness({ onConfirm = () => {}, destructive }: { onConfirm?: () => void; destructive?: boolean }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)}>
        Delete event
      </button>
      <ConfirmDialog
        open={open}
        title="Delete this event?"
        confirmLabel="Delete"
        cancelLabel="Keep"
        destructive={destructive}
        onConfirm={() => {
          onConfirm();
          setOpen(false);
        }}
        onCancel={() => setOpen(false)}
      />
    </>
  );
}

async function openDialog() {
  const opener = screen.getByRole("button", { name: "Delete event" });
  await userEvent.click(opener);
  return opener;
}

describe("ConfirmDialog", () => {
  test("is a modal dialog with an accessible name and moves focus into itself", async () => {
    render(<Harness />);
    await openDialog();
    const dialog = screen.getByRole("dialog", { name: "Delete this event?" });
    expect(dialog).toContainElement(document.activeElement as HTMLElement);
    expect(screen.getByRole("button", { name: "Keep" })).toHaveFocus();
  });

  test("Escape cancels without confirming and returns focus to the opener", async () => {
    const onConfirm = vi.fn();
    render(<Harness onConfirm={onConfirm} />);
    const opener = await openDialog();
    await userEvent.keyboard("{Escape}");
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(onConfirm).not.toHaveBeenCalled();
    expect(opener).toHaveFocus();
  });

  test("a press on the backdrop cancels, a press inside does not", async () => {
    const onConfirm = vi.fn();
    render(<Harness onConfirm={onConfirm} />);
    const opener = await openDialog();
    await userEvent.click(screen.getByRole("heading", { name: "Delete this event?" }));
    const dialog = screen.getByRole("dialog");
    await userEvent.click(dialog);
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(onConfirm).not.toHaveBeenCalled();
    expect(opener).toHaveFocus();
  });

  test("a press on the backdrop is ignored while busy", async () => {
    const onCancel = vi.fn();
    render(<ConfirmDialog open title="Delete this event?" confirmLabel="Delete" cancelLabel="Keep" busy onConfirm={() => {}} onCancel={onCancel} />);
    await userEvent.click(screen.getByRole("dialog"));
    expect(onCancel).not.toHaveBeenCalled();
  });

  test("Tab on the last control wraps to the first, and Shift+Tab wraps back", async () => {
    render(<Harness />);
    await openDialog();
    const keep = screen.getByRole("button", { name: "Keep" });
    const del = screen.getByRole("button", { name: "Delete" });
    keep.focus();
    await userEvent.tab();
    expect(del).toHaveFocus();
    await userEvent.tab({ shift: true });
    expect(keep).toHaveFocus();
  });

  test("confirm runs the action once, closes and returns focus", async () => {
    const onConfirm = vi.fn();
    render(<Harness onConfirm={onConfirm} />);
    const opener = await openDialog();
    await userEvent.click(screen.getByRole("button", { name: "Delete" }));
    expect(onConfirm).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(opener).toHaveFocus();
  });

  test("fills the confirm action in the danger colour when the action is destructive", async () => {
    render(<Harness destructive />);
    await openDialog();
    expect(screen.getByRole("button", { name: "Delete" })).toHaveClass("confirm-dialog__button--danger");
    expect(screen.getByRole("button", { name: "Keep" })).not.toHaveClass("confirm-dialog__button--danger");
    expect(readComponentCss("ConfirmDialog")).toMatch(/\.confirm-dialog__button--danger \{[^}]*background: var\(--color-danger\);/);
  });

  test("does not use the danger fill for an action that destroys nothing", async () => {
    render(<Harness />);
    await openDialog();
    expect(screen.getByRole("button", { name: "Delete" })).not.toHaveClass("confirm-dialog__button--danger");
  });

  test("has a 44 px target rule under the coarse pointer", () => {
    expect(hasCoarseTarget(readComponentCss("ConfirmDialog"), ".confirm-dialog__button")).toBe(true);
  });
});
