import { act, render, screen } from "@testing-library/react";
import { describe, expect, test } from "vitest";
import { setViewportWidth } from "../test/mockViewport";
import { useViewport } from "./useViewport";

function Probe() {
  return <p data-testid="v">{useViewport()}</p>;
}

describe("useViewport", () => {
  test.each([[1280, "desktop"], [768, "tablet"], [640, "tablet"], [639, "phone"], [390, "phone"]])("width %i is %s", (w, name) => {
    setViewportWidth(w);
    render(<Probe />);
    expect(screen.getByTestId("v")).toHaveTextContent(name);
  });

  test("changes when the mocked width changes", () => {
    setViewportWidth(1280);
    render(<Probe />);
    expect(screen.getByTestId("v")).toHaveTextContent("desktop");
    act(() => setViewportWidth(768));
    expect(screen.getByTestId("v")).toHaveTextContent("tablet");
    act(() => setViewportWidth(390));
    expect(screen.getByTestId("v")).toHaveTextContent("phone");
  });
});
