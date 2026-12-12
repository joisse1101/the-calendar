import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { Server, type AddressInfo } from "node:net";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";

describe("index module", () => {
  it("opens no database file and starts no listener when imported", async () => {
    const listen = vi.spyOn(Server.prototype, "listen");
    const fileExistedBefore = existsSync("data/calendar.db");

    const index = await import("./index.js");

    expect(listen).not.toHaveBeenCalled();
    expect(existsSync("data/calendar.db")).toBe(fileExistedBefore);
    expect(typeof index.start).toBe("function");
    expect(index.DEFAULT_PORT).toBe(3000);
    expect(index.DEFAULT_DATABASE_FILE).toBe("data/calendar.db");
    listen.mockRestore();
  });
});

describe("WEB_DIR", () => {
  const scratchDir = fileURLToPath(new URL("../../.scratch/", import.meta.url));
  const pageHtml = "<!doctype html><title>mock calendar page</title>";
  let webDir: string;

  beforeAll(() => {
    mkdirSync(scratchDir, { recursive: true });
    webDir = mkdtempSync(join(scratchDir, "web-dir-"));
    writeFileSync(join(webDir, "index.html"), pageHtml);
  });

  afterAll(() => {
    rmSync(webDir, { recursive: true, force: true });
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it.each([
    ["absolute", () => webDir],
    ["relative", () => relative(process.cwd(), webDir)],
  ])("serves the page from an %s folder", async (_kind, folder) => {
    vi.spyOn(console, "log").mockImplementation(() => undefined);
    const { start } = await import("./index.js");
    const server = start({ DATABASE_FILE: ":memory:", PORT: "0", WEB_DIR: folder() });
    await new Promise((done) => server.once("listening", done));
    const { port } = server.address() as AddressInfo;

    const res = await fetch(`http://localhost:${port}/changes`);
    const body = await res.text();
    await new Promise((done) => server.close(done));

    expect(res.status).toBe(200);
    expect(body).toBe(pageHtml);
  });

  it("refuses to start when the folder has no index.html", async () => {
    const { start } = await import("./index.js");

    expect(() => start({ DATABASE_FILE: ":memory:", PORT: "0", WEB_DIR: join(webDir, "missing") })).toThrow(
      "WEB_DIR",
    );
  });
});
