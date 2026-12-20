import { describe, expect, it } from "vitest";
import {
  cameraDayBodySchema,
  cameraDayQuerySchema,
  cameraDaysBodySchema,
  cameraRangeSchema,
  errorBodySchema,
} from "./index.js";

const video = { name: "cam_20261220065753.mp4", kind: "video", time: "2026-12-20T06:57:53", lengthSeconds: 90.5 };
const image = { name: "cam_20261220065753.jpg", kind: "image", time: "2026-12-20T06:57:53", lengthSeconds: null };

describe("camera day body", () => {
  it("accepts the off state and a list of items", () => {
    expect(cameraDayBodySchema.safeParse({ state: "off" }).success).toBe(true);
    expect(cameraDayBodySchema.safeParse({ state: "ok", items: [video, image] }).success).toBe(true);
    expect(cameraDayBodySchema.safeParse({ state: "ok", items: [] }).success).toBe(true);
  });

  it("accepts a video of unknown length", () => {
    expect(cameraDayBodySchema.safeParse({ state: "ok", items: [{ ...video, lengthSeconds: null }] }).success).toBe(
      true,
    );
  });

  it("rejects a bad kind, a zero length, a zone in the time and a missing state", () => {
    const bad = (item: object) => cameraDayBodySchema.safeParse({ state: "ok", items: [item] }).success;
    expect(bad({ ...video, kind: "audio" })).toBe(false);
    expect(bad({ ...video, lengthSeconds: 0 })).toBe(false);
    expect(bad({ ...video, time: "2026-12-20T06:57:53Z" })).toBe(false);
    expect(bad({ ...video, lengthSeconds: undefined })).toBe(false);
    expect(cameraDayBodySchema.safeParse({ items: [video] }).success).toBe(false);
    expect(cameraDayBodySchema.safeParse({ state: "ok" }).success).toBe(false);
  });
});

describe("camera days body", () => {
  it("accepts the off state and a list of dates", () => {
    expect(cameraDaysBodySchema.safeParse({ state: "off" }).success).toBe(true);
    expect(cameraDaysBodySchema.safeParse({ state: "ok", days: ["2026-12-20", "2026-12-21"] }).success).toBe(true);
  });

  it("rejects a date that is not real or not a date", () => {
    expect(cameraDaysBodySchema.safeParse({ state: "ok", days: ["2026-02-30"] }).success).toBe(false);
    expect(cameraDaysBodySchema.safeParse({ state: "ok", days: ["20261220"] }).success).toBe(false);
  });
});

describe("camera day query", () => {
  it("accepts a real date", () => {
    expect(cameraDayQuerySchema.safeParse({ year: "2026", month: "12", day: "20" }).success).toBe(true);
    expect(cameraDayQuerySchema.safeParse({ year: "2028", month: "02", day: "29" }).success).toBe(true);
  });

  it("rejects a short year, a bad month, a bad day and a date that does not exist", () => {
    expect(cameraDayQuerySchema.safeParse({ year: "26", month: "12", day: "20" }).success).toBe(false);
    expect(cameraDayQuerySchema.safeParse({ year: "2026", month: "13", day: "20" }).success).toBe(false);
    expect(cameraDayQuerySchema.safeParse({ year: "2026", month: "12", day: "32" }).success).toBe(false);
    expect(cameraDayQuerySchema.safeParse({ year: "2027", month: "02", day: "29" }).success).toBe(false);
    expect(cameraDayQuerySchema.safeParse({ year: "2026", month: "12", day: ".." }).success).toBe(false);
  });
});

describe("camera range", () => {
  it("accepts a range of 100 days and refuses one of 101", () => {
    expect(cameraRangeSchema.safeParse({ from: "2026-01-01", to: "2026-04-11" }).success).toBe(true);
    expect(cameraRangeSchema.safeParse({ from: "2026-01-01", to: "2026-04-12" }).success).toBe(false);
  });

  it("rejects a value that is not a date", () => {
    expect(cameraRangeSchema.safeParse({ from: "2026-01-01T00:00:00Z", to: "2026-01-02" }).success).toBe(false);
  });
});

describe("feed_unreadable error", () => {
  it("is an accepted error code", () => {
    const body = { error: { code: "feed_unreadable", message: "The camera folder cannot be read" } };
    expect(errorBodySchema.safeParse(body).success).toBe(true);
  });
});
