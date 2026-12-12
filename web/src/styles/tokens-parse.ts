import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

export type Theme = "light" | "dark";

const here = dirname(fileURLToPath(import.meta.url));
export const tokensPath = join(here, "tokens.css");

function declarations(block: string): Record<string, string> {
  const out: Record<string, string> = {};
  const clean = block.replace(/\/\*[\s\S]*?\*\//g, "");
  for (const m of clean.matchAll(/(--[\w-]+)\s*:\s*([^;]+);/g)) {
    out[m[1]] = m[2].trim();
  }
  return out;
}

/** Reads the real tokens.css and returns the custom properties of each theme. */
export function readTokens(css: string = readFileSync(tokensPath, "utf8")): Record<Theme, Record<string, string>> {
  const light = css.match(/:root\s*\{([\s\S]*?)\}/);
  const dark = css.match(/:root\[data-theme="dark"\]\s*\{([\s\S]*?)\}/);
  if (!light || !dark) throw new Error("tokens.css must define :root and :root[data-theme=\"dark\"]");
  return { light: declarations(light[1]), dark: declarations(dark[1]) };
}
