import {
  cameraDayBodySchema,
  cameraDaysBodySchema,
  errorBodySchema,
  RANGE_MAX_DAYS,
} from "@calendar/shared";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { createApp } from "./app.js";
import { createCameraFeed } from "./cameraFeed.js";
import { openDatabase } from "./db.js";
import { createLengthCache } from "./lengthCache.js";
import { createRateLimit } from "./rateLimit.js";
import { asDevice, registerTestDevice } from "./testing/testDevice.js";

const scratchDir = fileURLToPath(new URL("../../.scratch/camera-tests/", import.meta.url));
const VIDEO = "cam_20261220065753.mp4";
const IMAGE = "cam_20261220065753.jpg";
const VIDEO_BYTES = "0123456789abcdefghij";
const FOOTAGE = `/footage/2026/12/20/${VIDEO}`;

let baseDir: string;
let feedDir: string;

beforeAll(() => {
  mkdirSync(scratchDir, { recursive: true });
  baseDir = mkdtempSync(join(scratchDir, "routes-"));
  feedDir = join(baseDir, "feed");
  mkdirSync(join(feedDir, "2026", "12", "20"), { recursive: true });
  writeFileSync(join(feedDir, "2026", "12", "20", VIDEO), VIDEO_BYTES);
  writeFileSync(join(feedDir, "2026", "12", "20", IMAGE), "mock image");
  writeFileSync(join(baseDir, "secret.mp4"), "MOCK-SECRET");
});

afterAll(() => {
  rmSync(baseDir, { recursive: true, force: true });
});

function setup(options: { feed?: boolean; middleware?: ReturnType<typeof createRateLimit> } = {}) {
  const { feed = true, middleware } = options;
  const db = openDatabase(":memory:");
  const cameraFeed = feed
    ? createCameraFeed(feedDir, { lengths: createLengthCache(async () => 4.2) })
    : undefined;
  const raw = createApp(db, { cameraFeed, middleware });
  return { raw, app: asDevice(raw, registerTestDevice(db)) };
}

async function errorCode(res: Response): Promise<string> {
  return errorBodySchema.parse(await res.json()).error.code;
}

describe("GET /api/camera/items", () => {
  it("answers the day's items in time order", async () => {
    const res = await setup().app.request("/api/camera/items?date=2026-12-20");
    const body = cameraDayBodySchema.parse(await res.json());

    expect(res.status).toBe(200);
    expect(body).toEqual({
      state: "ok",
      items: [
        { name: VIDEO, kind: "video", time: "2026-12-20T06:57:53", lengthSeconds: 4.2 },
        { name: IMAGE, kind: "image", time: "2026-12-20T06:57:53", lengthSeconds: null },
      ],
    });
  });

  it("answers an empty list for a day without a folder", async () => {
    const res = await setup().app.request("/api/camera/items?date=2026-12-21");

    expect(await res.json()).toEqual({ state: "ok", items: [] });
  });

  it("answers state off with 200 when no feed is configured", async () => {
    const res = await setup({ feed: false }).app.request("/api/camera/items?date=2026-12-20");

    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ state: "off" });
  });

  it("answers 400 for a date that is not a date", async () => {
    const res = await setup().app.request("/api/camera/items?date=2026-13-40");

    expect(res.status).toBe(400);
    expect(await errorCode(res)).toBe("bad_request");
  });

  it("answers 401 to an unregistered device", async () => {
    const res = await setup().raw.request("/api/camera/items?date=2026-12-20");

    expect(res.status).toBe(401);
    expect(await errorCode(res)).toBe("device_unregistered");
  });

  it("answers 503 feed_unreadable when the feed folder is missing", async () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    const db = openDatabase(":memory:");
    const cameraFeed = createCameraFeed(join(baseDir, "no-such-feed"));
    const app = asDevice(createApp(db, { cameraFeed }), registerTestDevice(db));

    const res = await app.request("/api/camera/items?date=2026-12-20");

    expect(res.status).toBe(503);
    expect(await errorCode(res)).toBe("feed_unreadable");
    vi.restoreAllMocks();
  });
});

describe("GET /api/camera/days", () => {
  it("answers the dates that hold footage", async () => {
    const res = await setup().app.request("/api/camera/days?from=2026-12-18&to=2026-12-22");

    expect(res.status).toBe(200);
    expect(cameraDaysBodySchema.parse(await res.json())).toEqual({ state: "ok", days: ["2026-12-20"] });
  });

  it("answers state off with 200 when no feed is configured", async () => {
    const res = await setup({ feed: false }).app.request("/api/camera/days?from=2026-12-18&to=2026-12-22");

    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ state: "off" });
  });

  it("accepts a range of 100 days and refuses 101", async () => {
    const { app } = setup();
    const from = "2026-01-01";
    const at = (days: number) => new Date(Date.parse(from) + days * 86_400_000).toISOString().slice(0, 10);

    const ok = await app.request(`/api/camera/days?from=${from}&to=${at(RANGE_MAX_DAYS)}`);
    const tooLong = await app.request(`/api/camera/days?from=${from}&to=${at(RANGE_MAX_DAYS + 1)}`);

    expect(ok.status).toBe(200);
    expect(tooLong.status).toBe(400);
    expect(await errorCode(tooLong)).toBe("bad_request");
  });

  it("answers 401 to an unregistered device", async () => {
    const res = await setup().raw.request("/api/camera/days?from=2026-12-18&to=2026-12-22");

    expect(res.status).toBe(401);
  });

  it("is limited by the /api request limit", async () => {
    const { app } = setup({ middleware: createRateLimit({ limit: 3, getIp: () => "mock-ip" }) });
    const statuses: number[] = [];
    for (let index = 0; index < 4; index += 1) {
      statuses.push((await app.request("/api/camera/days?from=2026-12-18&to=2026-12-22")).status);
    }

    expect(statuses).toEqual([200, 200, 200, 429]);
  });
});

describe("GET /footage", () => {
  it("serves the whole file to a registered device", async () => {
    const res = await setup().app.request(FOOTAGE);

    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toBe("video/mp4");
    expect(res.headers.get("accept-ranges")).toBe("bytes");
    expect(res.headers.get("content-length")).toBe(String(VIDEO_BYTES.length));
    expect(res.headers.get("cache-control")).toBe("private, no-store");
    expect(await res.text()).toBe(VIDEO_BYTES);
  });

  it("serves an image as image/jpeg", async () => {
    const res = await setup().app.request(`/footage/2026/12/20/${IMAGE}`);

    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toBe("image/jpeg");
    expect(await res.text()).toBe("mock image");
  });

  it("answers 401 to an unregistered device", async () => {
    const res = await setup().raw.request(FOOTAGE);

    expect(res.status).toBe(401);
    expect(await errorCode(res)).toBe("device_unregistered");
  });

  it.each([
    ["bytes=2-5", "2345", "bytes 2-5/20"],
    ["bytes=15-", "fghij", "bytes 15-19/20"],
    ["bytes=-4", "ghij", "bytes 16-19/20"],
    ["bytes=18-999", "ij", "bytes 18-19/20"],
  ])("answers 206 for the range %s", async (range, expected, contentRange) => {
    const res = await setup().app.request(FOOTAGE, { headers: { range } });

    expect(res.status).toBe(206);
    expect(res.headers.get("content-range")).toBe(contentRange);
    expect(res.headers.get("content-length")).toBe(String(expected.length));
    expect(res.headers.get("accept-ranges")).toBe("bytes");
    expect(await res.text()).toBe(expected);
  });

  it.each(["bytes=20-", "bytes=30-40", "bytes=-0"])("answers 416 for the range %s", async (range) => {
    const res = await setup().app.request(FOOTAGE, { headers: { range } });

    expect(res.status).toBe(416);
    expect(res.headers.get("content-range")).toBe("bytes */20");
  });

  it("answers 404 for a missing file", async () => {
    const res = await setup().app.request("/footage/2026/12/20/cam_20261220090000.mp4");

    expect(res.status).toBe(404);
    expect(await errorCode(res)).toBe("not_found");
  });

  it("answers 404 for every address when no feed is configured", async () => {
    const res = await setup({ feed: false }).app.request(FOOTAGE);

    expect(res.status).toBe(404);
    expect(await errorCode(res)).toBe("not_found");
  });

  it.each([
    "/footage/2026/12/20/..%2f..%2f..%2fsecret.mp4",
    "/footage/2026/12/20/%2e%2e%2f%2e%2e%2f%2e%2e%2fsecret.mp4",
    "/footage/%2e%2e/12/20/cam_20261220065753.mp4",
    "/footage/2026/12/%2e%2e/cam_20261220065753.mp4",
    "/footage/2026/12/20/notes.txt",
    "/footage/2026/12/20",
    "/footage",
  ])("answers 404 JSON for %s", async (path) => {
    const res = await setup().app.request(path);

    expect(res.status).toBe(404);
    expect(await errorCode(res)).toBe("not_found");
  });

  it("is not limited by the /api request limit", async () => {
    const { app } = setup({ middleware: createRateLimit({ limit: 120, getIp: () => "mock-ip" }) });
    const statuses = new Set<number>();
    for (let index = 0; index < 150; index += 1) {
      const res = await app.request(`/footage/2026/12/20/${IMAGE}`);
      statuses.add(res.status);
      await res.arrayBuffer();
    }

    expect([...statuses]).toEqual([200]);
  });
});
