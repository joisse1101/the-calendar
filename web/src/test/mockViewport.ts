import { vi } from "vitest";

type Listener = (event: { matches: boolean; media: string }) => void;

function evaluate(query: string, width: number): boolean {
  // Only width conditions are evaluated; other features (pointer, hover) are false.
  return query.split(/\s+and\s+/i).every((part) => {
    const m = /\(\s*(min|max)-width\s*:\s*(\d+(?:\.\d+)?)px\s*\)/.exec(part);
    if (!m) return false;
    return m[1] === "min" ? width >= Number(m[2]) : width <= Number(m[2]);
  });
}

const lists = new Set<{ query: string; listeners: Set<Listener>; mql: MediaQueryList }>();
let currentWidth = 1280;

/** Installs a window.matchMedia mock at `width` and notifies listeners of earlier calls. */
export function setViewportWidth(width: number): void {
  currentWidth = width;
  if (!window.matchMedia || !(window.matchMedia as { mocked?: boolean }).mocked) {
    const mock = vi.fn((query: string) => {
      const listeners = new Set<Listener>();
      const mql = {
        media: query,
        get matches() {
          return evaluate(query, currentWidth);
        },
        onchange: null,
        addEventListener: (_: string, l: Listener) => listeners.add(l),
        removeEventListener: (_: string, l: Listener) => listeners.delete(l),
        addListener: (l: Listener) => listeners.add(l),
        removeListener: (l: Listener) => listeners.delete(l),
        dispatchEvent: () => true,
      } as unknown as MediaQueryList;
      lists.add({ query, listeners, mql });
      return mql;
    });
    (mock as unknown as { mocked: boolean }).mocked = true;
    Object.defineProperty(window, "matchMedia", { configurable: true, writable: true, value: mock });
  }
  Object.defineProperty(window, "innerWidth", { configurable: true, writable: true, value: width });
  for (const { query, listeners } of lists) {
    for (const l of [...listeners]) l({ matches: evaluate(query, width), media: query });
  }
}
