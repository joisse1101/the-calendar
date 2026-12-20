import { mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { FeedUnreadableError, createCameraFeed } from "./cameraFeed.js";
import { createLengthCache } from "./lengthCache.js";

const scratchDir = fileURLToPath(new URL("../../.scratch/camera-tests/", import.meta.url));
const VIDEO = "cam_20261220065753.mp4";
const IMAGE = "cam_20261220065753.jpg";
const LATER_VIDEO = "cam_20261220070000.mp4";

let baseDir: string;
let feedDir: string;
let canSymlink = true;
const SKIP_REASON = "this machine cannot create symlinks (EPERM)";

function trySymlink(target: string, path: string, type: "file" | "dir" | "junction"): boolean {
  try {
    symlinkSync(target, path, type);
    return true;
  } catch {
    return false;
  }
}

function makeFeed(name: string): string {
  const dir = join(baseDir, name);
  mkdirSync(join(dir, "2026", "12", "20"), { recursive: true });
  return dir;
}

function dayDir(feed: string, day = "20"): string {
  return join(feed, "2026", "12", day);
}

const fakeLengths = createLengthCache(async () => 12.5);

beforeAll(() => {
  mkdirSync(scratchDir, { recursive: true });
  baseDir = mkdtempSync(join(scratchDir, "feed-"));
  feedDir = makeFeed("feed");
  writeFileSync(join(dayDir(feedDir), VIDEO), "mock video");
  writeFileSync(join(dayDir(feedDir), IMAGE), "mock image");
  writeFileSync(join(dayDir(feedDir), LATER_VIDEO), "mock video 2");
  writeFileSync(join(dayDir(feedDir), "notes.txt"), "not footage");
  writeFileSync(join(dayDir(feedDir), "cam_20261219065753.mp4"), "other day");
  mkdirSync(dayDir(feedDir, "21"), { recursive: true });
  writeFileSync(join(dayDir(feedDir, "21"), "cam_20261220010101.mp4"), "wrong date folder");
  writeFileSync(join(baseDir, "secret.mp4"), "MOCK-SECRET");
  canSymlink = trySymlink(join(baseDir, "secret.mp4"), join(dayDir(feedDir), "cam_20261220080000.mp4"), "file");
});

afterAll(() => {
  rmSync(baseDir, { recursive: true, force: true });
});

describe("listDay", () => {
  it("lists matching files in time order with the video length and null for an image", async () => {
    const feed = createCameraFeed(feedDir, { lengths: fakeLengths });

    const items = await feed.listDay("2026", "12", "20");

    const names = items.map((item) => item.name).filter((name) => !name.endsWith("080000.mp4"));
    expect(names).toEqual([VIDEO, IMAGE, LATER_VIDEO]);
    expect(items.find((item) => item.name === VIDEO)?.lengthSeconds).toBe(12.5);
    expect(items.find((item) => item.name === IMAGE)?.lengthSeconds).toBeNull();
  });

  it("returns an empty list when the day folder is missing", async () => {
    const feed = createCameraFeed(feedDir, { lengths: fakeLengths });

    expect(await feed.listDay("2026", "12", "25")).toEqual([]);
  });

  it("gives a null length when reading the video fails", async () => {
    const failing = createLengthCache(async () => {
      throw new Error("mock read failure");
    });
    const feed = createCameraFeed(feedDir, { lengths: failing });

    const items = await feed.listDay("2026", "12", "20");

    expect(items.find((item) => item.name === VIDEO)?.lengthSeconds).toBeNull();
  });

  it("reads at most eight lengths at a time", async () => {
    const feed = makeFeed("feed-many");
    for (let second = 10; second < 40; second += 1) {
      writeFileSync(join(dayDir(feed), `cam_202612200700${second}.mp4`), "mock");
    }
    let running = 0;
    let peak = 0;
    const slow = createLengthCache(async () => {
      running += 1;
      peak = Math.max(peak, running);
      await new Promise((done) => setTimeout(done, 5));
      running -= 1;
      return 3;
    });

    const items = await createCameraFeed(feed, { lengths: slow }).listDay("2026", "12", "20");

    expect(items).toHaveLength(30);
    expect(peak).toBeLessThanOrEqual(8);
    expect(peak).toBeGreaterThan(1);
  });

  it("does not list a symlink that points out of the feed", async (context) => {
    if (!canSymlink) context.skip(SKIP_REASON);
    const items = await createCameraFeed(feedDir, { lengths: fakeLengths }).listDay("2026", "12", "20");

    expect(items.map((item) => item.name)).not.toContain("cam_20261220080000.mp4");
  });

  it("lists a symlink that points inside the feed", async (context) => {
    const feed = makeFeed("feed-inside");
    writeFileSync(join(dayDir(feed), VIDEO), "mock");
    if (!trySymlink(join(dayDir(feed), VIDEO), join(dayDir(feed), LATER_VIDEO), "file")) {
      context.skip(SKIP_REASON);
    }

    const items = await createCameraFeed(feed, { lengths: fakeLengths }).listDay("2026", "12", "20");

    expect(items.map((item) => item.name)).toEqual([VIDEO, LATER_VIDEO]);
  });

  it("follows a feed root that is itself a symlink", async (context) => {
    const link = join(baseDir, "feed-link");
    if (!trySymlink(feedDir, link, "junction")) context.skip(SKIP_REASON);

    const items = await createCameraFeed(link, { lengths: fakeLengths }).listDay("2026", "12", "20");

    expect(items.map((item) => item.name)).toContain(VIDEO);
  });

  it("does not list a day folder that is a symlink out of the feed", async (context) => {
    const feed = makeFeed("feed-dirlink");
    rmSync(dayDir(feed, "20"), { recursive: true, force: true });
    const outside = join(baseDir, "outside-day");
    mkdirSync(outside, { recursive: true });
    writeFileSync(join(outside, VIDEO), "mock");
    if (!trySymlink(outside, dayDir(feed, "20"), "junction")) context.skip(SKIP_REASON);

    const feedApi = createCameraFeed(feed, { lengths: fakeLengths });

    expect(await feedApi.listDay("2026", "12", "20")).toEqual([]);
    expect(await feedApi.openFile("2026", "12", "20", VIDEO)).toBeNull();
  });

  it("throws the feed error when the feed folder is missing", async () => {
    const feed = createCameraFeed(join(baseDir, "no-such-feed"), { lengths: fakeLengths });

    await expect(feed.listDay("2026", "12", "20")).rejects.toBeInstanceOf(FeedUnreadableError);
    await expect(feed.daysWithFootage("2026-12-01", "2026-12-31")).rejects.toBeInstanceOf(FeedUnreadableError);
  });

  it("throws the feed error when the feed is a file", async () => {
    const feed = createCameraFeed(join(baseDir, "secret.mp4"), { lengths: fakeLengths });

    await expect(feed.listDay("2026", "12", "20")).rejects.toBeInstanceOf(FeedUnreadableError);
  });
});

describe("daysWithFootage", () => {
  it("returns only the dates that hold a matching file", async () => {
    const feed = createCameraFeed(feedDir, { lengths: fakeLengths });

    expect(await feed.daysWithFootage("2026-12-18", "2026-12-22")).toEqual(["2026-12-20"]);
  });

  it("does not read video lengths", async () => {
    let reads = 0;
    const counting = createLengthCache(async () => {
      reads += 1;
      return 1;
    });

    await createCameraFeed(feedDir, { lengths: counting }).daysWithFootage("2026-12-01", "2026-12-31");

    expect(reads).toBe(0);
  });
});

describe("openFile", () => {
  it("returns the real path, size and kind of a matching file", async () => {
    const file = await createCameraFeed(feedDir).openFile("2026", "12", "20", VIDEO);

    expect(file).toMatchObject({ size: "mock video".length, kind: "video" });
    expect(file?.path.endsWith(VIDEO)).toBe(true);
  });

  it.each([
    ["a missing file", ["2026", "12", "20", "cam_20261220090000.mp4"]],
    ["a name for another date", ["2026", "12", "20", "cam_20261219065753.mp4"]],
    ["a name that does not match", ["2026", "12", "20", "notes.txt"]],
    ["a .. day", ["2026", "12", "..", VIDEO]],
    ["an encoded .. year", ["%2e%2e", "12", "20", VIDEO]],
    ["a .. in the name", ["2026", "12", "20", "../../../secret.mp4"]],
    ["a slash in the name", ["2026", "12", "20", "sub/cam_20261220065753.mp4"]],
    ["a backslash in the name", ["2026", "12", "20", "sub\\cam_20261220065753.mp4"]],
    ["a NUL in the name", ["2026", "12", "20", "cam_20261220065753.mp4\0"]],
    ["a month that is no month", ["2026", "13", "20", VIDEO]],
  ])("returns null for %s", async (_label, [year, month, day, name]) => {
    expect(await createCameraFeed(feedDir).openFile(year, month, day, name)).toBeNull();
  });

  it("returns null for a symlink that points out of the feed", async (context) => {
    if (!canSymlink) context.skip(SKIP_REASON);

    expect(await createCameraFeed(feedDir).openFile("2026", "12", "20", "cam_20261220080000.mp4")).toBeNull();
  });

  it("does not match a sibling folder that starts with the feed's name", async (context) => {
    const feed = makeFeed("feed-sib");
    const sibling = makeFeed("feed-sib-other");
    writeFileSync(join(dayDir(sibling), VIDEO), "mock");
    rmSync(dayDir(feed, "20"), { recursive: true, force: true });
    if (!trySymlink(dayDir(sibling), dayDir(feed, "20"), "junction")) context.skip(SKIP_REASON);

    expect(await createCameraFeed(feed).openFile("2026", "12", "20", VIDEO)).toBeNull();
  });

  it("throws the feed error when the feed folder is missing", async () => {
    const feed = createCameraFeed(join(baseDir, "no-such-feed"));

    await expect(feed.openFile("2026", "12", "20", VIDEO)).rejects.toBeInstanceOf(FeedUnreadableError);
  });
});
