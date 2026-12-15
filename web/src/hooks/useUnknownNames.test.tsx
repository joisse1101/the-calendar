import { renderHook } from "@testing-library/react";
import type { ReactNode } from "react";
import { describe, expect, test, vi } from "vitest";
import { mockEvent } from "../views/fixtures";
import { TEST_SESSION, TestSession } from "../test/session";
import { useUnknownNames } from "./useUnknownNames";

function setup(updatedBy: number | null, people: number[] = []) {
  const refresh = vi.fn();
  const event = { ...mockEvent("Choir", new Date(2030, 2, 4), 9), updatedBy, people };
  const wrapper = ({ children }: { children: ReactNode }) => (
    <TestSession session={{ ...TEST_SESSION, refresh }}>{children}</TestSession>
  );
  const view = renderHook(({ events }) => useUnknownNames(events), { wrapper, initialProps: { events: [event] } });
  return { refresh, event, view };
}

describe("useUnknownNames", () => {
  test("asks for the session again, once, for a last editor it does not know", () => {
    const { refresh, event, view } = setup(9);
    expect(refresh).toHaveBeenCalledTimes(1);
    view.rerender({ events: [{ ...event }] });
    expect(refresh).toHaveBeenCalledTimes(1);
  });

  test("asks for an unknown person too, and for nothing when every id is known", () => {
    expect(setup(null, [8]).refresh).toHaveBeenCalledTimes(1);
    expect(setup(2, [1]).refresh).not.toHaveBeenCalled();
    expect(setup(null).refresh).not.toHaveBeenCalled();
  });
});
