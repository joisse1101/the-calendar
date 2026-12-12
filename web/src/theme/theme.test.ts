import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, test } from "vitest";
import { resolveTheme, saveTheme } from "./theme";

const html = readFileSync(join(dirname(fileURLToPath(import.meta.url)), "../../index.html"), "utf8");
const inline = /<head>[\s\S]*?<script>([\s\S]*?)<\/script>[\s\S]*?<\/head>/.exec(html)?.[1] ?? "";

type Store = { getItem: (k: string) => string | null; setItem: (k: string, v: string) => void };
const store = (value: string | null): Store => ({ getItem: () => value, setItem: () => {} });
const throwing: Store = {
  getItem: () => {
    throw new Error("blocked");
  },
  setItem: () => {
    throw new Error("blocked");
  },
};
const media = (dark: boolean) => () => ({ matches: dark });

function runInline(storage: Store, mm: ReturnType<typeof media>): string | null {
  const doc = document.implementation.createHTMLDocument("t");
  new Function("localStorage", "matchMedia", "document", inline)(storage, mm, doc);
  return doc.documentElement.getAttribute("data-theme");
}

describe("head script in index.html", () => {
  test("is found in head", () => expect(inline.trim()).not.toBe(""));
  test("stored dark wins over a light device", () => expect(runInline(store("dark"), media(false))).toBe("dark"));
  test("device dark with nothing stored", () => expect(runInline(store(null), media(true))).toBe("dark"));
  test("no preference and nothing stored gives light", () => expect(runInline(store(null), media(false))).toBe("light"));
  test("storage error falls back to the device preference without throwing", () => {
    expect(runInline(throwing, media(true))).toBe("dark");
    expect(runInline(throwing, media(false))).toBe("light");
  });
});

describe("theme module", () => {
  test("stored dark", () => expect(resolveTheme(store("dark"), media(false))).toBe("dark"));
  test("device dark, nothing stored", () => expect(resolveTheme(store(null), media(true))).toBe("dark"));
  test("storage error", () => expect(resolveTheme(throwing, media(true))).toBe("dark"));
  test("invalid stored value is ignored", () => expect(resolveTheme(store("blue"), media(false))).toBe("light"));
  test("saveTheme reports failure without throwing", () => {
    expect(saveTheme("dark", throwing)).toBe(false);
    expect(saveTheme("dark", store(null))).toBe(true);
  });
});
