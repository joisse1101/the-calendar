import { describe, expect, it } from "vitest";
import { compareCameraItems, parseCameraName } from "./cameraNames.js";

const DAY = "2026-12-20";

describe("parseCameraName", () => {
  it("reads a video name", () => {
    expect(parseCameraName("cam_20261220065753.mp4", DAY)).toEqual({
      name: "cam_20261220065753.mp4",
      kind: "video",
      time: "2026-12-20T06:57:53",
    });
  });

  it("reads an image name with a prefix that holds underscores", () => {
    expect(parseCameraName("front_door_20261220235959.jpg", DAY)).toEqual({
      name: "front_door_20261220235959.jpg",
      kind: "image",
      time: "2026-12-20T23:59:59",
    });
  });

  it.each([
    "notes.txt",
    "cam_2026.mp4",
    "cam_20261220065753.MP4",
    "cam_20261220065753.png",
    "cam_20261220065753.mp4.part",
    "_20261220065753.mp4",
    "cam_202612200657530.mp4",
    "cam20261220065753.mp4",
    "a/b_20261220065753.mp4",
    "a\\b_20261220065753.mp4",
  ])("returns null for the non-matching name %s", (name) => {
    expect(parseCameraName(name, DAY)).toBeNull();
  });

  it.each(["cam_20261320065753.mp4", "cam_20261220255753.mp4", "cam_20261220066053.mp4", "cam_20261220065760.mp4"])(
    "returns null for the impossible time in %s",
    (name) => {
      expect(parseCameraName(name, DAY)).toBeNull();
    },
  );

  it("returns null for a day that does not exist", () => {
    expect(parseCameraName("cam_20270229065753.mp4", "2027-02-29")).toBeNull();
  });

  it("returns null when the stamp's date is not the folder's date", () => {
    expect(parseCameraName("cam_20261219065753.mp4", DAY)).toBeNull();
  });
});

describe("compareCameraItems", () => {
  const item = (name: string) => {
    const parsed = parseCameraName(name, DAY);
    if (!parsed) throw new Error(`bad test name ${name}`);
    return parsed;
  };

  it("orders by time", () => {
    const names = ["cam_20261220100000.jpg", "cam_20261220065753.mp4", "cam_20261220065754.jpg"];
    const sorted = names.map(item).sort(compareCameraItems);
    expect(sorted.map((entry) => entry.name)).toEqual([
      "cam_20261220065753.mp4",
      "cam_20261220065754.jpg",
      "cam_20261220100000.jpg",
    ]);
  });

  it("puts the video first and then the images in file-name order at the same time", () => {
    const names = ["snap_20261220065753.jpg", "cam_20261220065753.jpg", "cam_20261220065753.mp4"];
    const sorted = names.map(item).sort(compareCameraItems);
    expect(sorted.map((entry) => entry.name)).toEqual([
      "cam_20261220065753.mp4",
      "cam_20261220065753.jpg",
      "snap_20261220065753.jpg",
    ]);
  });
});
