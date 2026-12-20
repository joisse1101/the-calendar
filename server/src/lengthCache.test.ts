import { describe, expect, it } from "vitest";
import { createLengthCache, SETTLE_MS } from "./lengthCache.js";

function setup(length: number | null = 90) {
  const clock = { ms: 10_000_000 };
  const reads: string[] = [];
  const cache = createLengthCache(async (path) => {
    reads.push(path);
    return length;
  }, () => clock.ms);
  return { clock, reads, cache };
}

const OLD = 10_000_000 - SETTLE_MS - 1;

describe("length cache", () => {
  it("does not read the header again on a second listing", async () => {
    const { reads, cache } = setup();
    expect(await cache.get("/feed/a.mp4", 1000, OLD)).toBe(90);
    expect(await cache.get("/feed/a.mp4", 1000, OLD)).toBe(90);
    expect(reads).toEqual(["/feed/a.mp4"]);
  });

  it("reads again when the size changes", async () => {
    const { reads, cache } = setup();
    await cache.get("/feed/a.mp4", 1000, OLD);
    await cache.get("/feed/a.mp4", 1001, OLD);
    expect(reads).toHaveLength(2);
  });

  it("reads again when the modified time changes", async () => {
    const { reads, cache } = setup();
    await cache.get("/feed/a.mp4", 1000, OLD);
    await cache.get("/feed/a.mp4", 1000, OLD - 5);
    expect(reads).toHaveLength(2);
  });

  it("keeps each path apart", async () => {
    const { reads, cache } = setup();
    await cache.get("/feed/a.mp4", 1000, OLD);
    await cache.get("/feed/b.mp4", 1000, OLD);
    expect(reads).toEqual(["/feed/a.mp4", "/feed/b.mp4"]);
  });

  it("does not keep a length of a file modified within the last minute", async () => {
    const { clock, reads, cache } = setup();
    const recent = clock.ms - SETTLE_MS;
    await cache.get("/feed/a.mp4", 1000, recent);
    await cache.get("/feed/a.mp4", 1000, recent);
    expect(reads).toHaveLength(2);
  });

  it("keeps the length once the file has been still for over a minute", async () => {
    const { clock, reads, cache } = setup();
    const mtime = clock.ms - 1000;
    await cache.get("/feed/a.mp4", 1000, mtime);
    clock.ms += SETTLE_MS + 1;
    await cache.get("/feed/a.mp4", 1000, mtime);
    await cache.get("/feed/a.mp4", 1000, mtime);
    expect(reads).toHaveLength(2);
  });

  it("does not keep an unknown length", async () => {
    const { reads, cache } = setup(null);
    expect(await cache.get("/feed/a.mp4", 1000, OLD)).toBeNull();
    expect(await cache.get("/feed/a.mp4", 1000, OLD)).toBeNull();
    expect(reads).toHaveLength(2);
  });
});
