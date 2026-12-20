import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { Server, type AddressInfo } from "node:net";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { openDatabase } from "./db.js";
import { registerTestDevice } from "./testing/testDevice.js";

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

describe("CAMERA_FEED", () => {
  const scratchDir = fileURLToPath(new URL("../../.scratch/camera-tests/", import.meta.url));
  const footage = "/footage/2026/12/20/cam_20261220065753.jpg";
  let baseDir: string;
  let feedDir: string;
  let databaseFile: string;
  let cookie: string;

  beforeAll(() => {
    mkdirSync(scratchDir, { recursive: true });
    baseDir = mkdtempSync(join(scratchDir, "start-up-"));
    feedDir = join(baseDir, "feed");
    mkdirSync(join(feedDir, "2026", "12", "20"), { recursive: true });
    writeFileSync(join(feedDir, "2026", "12", "20", "cam_20261220065753.jpg"), "mock image");
    databaseFile = join(baseDir, "calendar.db");
    const db = openDatabase(databaseFile);
    cookie = registerTestDevice(db).cookie;
    db.close();
  });

  afterAll(() => {
    rmSync(feedDir, { recursive: true, force: true });
    try {
      rmSync(baseDir, { recursive: true, force: true });
    } catch (error) {
      // start() gives no way to close the database it opens, and Windows keeps that file locked
      // until the process ends. The folder is under the git-ignored .scratch/, so it may stay.
      if ((error as NodeJS.ErrnoException).code !== "EPERM") throw error;
    }
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  async function fetchFootage(env: Record<string, string>): Promise<{ status: number; body: string }> {
    vi.spyOn(console, "log").mockImplementation(() => undefined);
    const { start } = await import("./index.js");
    const server = start({ DATABASE_FILE: databaseFile, PORT: "0", ...env });
    await new Promise((done) => server.once("listening", done));
    const { port } = server.address() as AddressInfo;
    const res = await fetch(`http://localhost:${port}${footage}`, { headers: { cookie } });
    const body = await res.text();
    await new Promise((done) => server.close(done));
    return { status: res.status, body };
  }

  it("serves footage from the folder when CAMERA_FEED is set", async () => {
    expect(await fetchFootage({ CAMERA_FEED: feedDir })).toEqual({ status: 200, body: "mock image" });
  });

  it.each([["missing", {}], ["empty", { CAMERA_FEED: "" }]])(
    "answers 404 for footage when CAMERA_FEED is %s",
    async (_kind, env) => {
      expect((await fetchFootage(env)).status).toBe(404);
    },
  );

  it("starts when the CAMERA_FEED folder does not exist and answers 503 when footage is asked for", async () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    expect((await fetchFootage({ CAMERA_FEED: join(baseDir, "missing") })).status).toBe(503);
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
