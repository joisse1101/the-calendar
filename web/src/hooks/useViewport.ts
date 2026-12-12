import { useSyncExternalStore } from "react";
import { VIEWPORT_QUERIES, type Viewport } from "../styles/breakpoints";

const ORDER: Viewport[] = ["phone", "tablet", "desktop"];

function current(): Viewport {
  if (typeof window === "undefined" || !window.matchMedia) return "desktop";
  return ORDER.find((v) => window.matchMedia(VIEWPORT_QUERIES[v]).matches) ?? "desktop";
}

function subscribe(onChange: () => void): () => void {
  if (typeof window === "undefined" || !window.matchMedia) return () => {};
  const lists = ORDER.map((v) => window.matchMedia(VIEWPORT_QUERIES[v]));
  for (const l of lists) l.addEventListener("change", onChange);
  return () => {
    for (const l of lists) l.removeEventListener("change", onChange);
  };
}

/** The current viewport name, updated when the window crosses a breakpoint. */
export function useViewport(): Viewport {
  return useSyncExternalStore(subscribe, current, () => "desktop");
}
