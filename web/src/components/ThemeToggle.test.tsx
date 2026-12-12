import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { ThemeToggle } from "./ThemeToggle";

beforeEach(() => {
  localStorage.clear();
  document.documentElement.setAttribute("data-theme", "light");
});
afterEach(() => vi.restoreAllMocks());

describe("ThemeToggle", () => {
  test("flips the attribute, stores the value and exposes the pressed state", async () => {
    render(<ThemeToggle />);
    const button = screen.getByRole("button", { name: "Dark theme" });
    expect(button).toHaveAttribute("aria-pressed", "false");
    await userEvent.click(button);
    expect(document.documentElement.getAttribute("data-theme")).toBe("dark");
    expect(localStorage.getItem("calendar-theme")).toBe("dark");
    expect(button).toHaveAttribute("aria-pressed", "true");
    await userEvent.click(button);
    expect(document.documentElement.getAttribute("data-theme")).toBe("light");
    expect(button).toHaveAttribute("aria-pressed", "false");
  });

  test("is operable by keyboard", async () => {
    render(<ThemeToggle />);
    await userEvent.tab();
    await userEvent.keyboard("{Enter}");
    expect(document.documentElement.getAttribute("data-theme")).toBe("dark");
  });

  test("still switches when storage throws, with no error shown", async () => {
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("blocked");
    });
    render(<ThemeToggle />);
    await userEvent.click(screen.getByRole("button", { name: "Dark theme" }));
    expect(document.documentElement.getAttribute("data-theme")).toBe("dark");
    expect(screen.queryByRole("alert")).toBeNull();
  });
});
