import { describe, expect, test } from "vitest";
import { image, video } from "../views/cameraFixtures";
import { describeItem, formatLength, groupByHour, itemUrl, nearestItem, secondsOfDay, sortItems, summariseItems } from "./cameraItems";

describe("camera items", () => {
  test("reads the seconds of the day from the time without a zone", () => {
    expect(secondsOfDay("2030-03-04T06:57:53")).toBe(25073);
  });

  test("sorts by time, then video before image, then by file name", () => {
    const sorted = sortItems([image("08:00:00"), video("08:00:00"), image("07:00:00")]);

    expect(sorted.map((item) => `${item.time.slice(11)} ${item.kind}`)).toEqual(["07:00:00 image", "08:00:00 video", "08:00:00 image"]);
  });

  test("picks the earlier of two items at the same distance", () => {
    expect(nearestItem(sortItems([image("06:00:00"), image("08:00:00")]), 7 * 3600)?.time).toBe("2030-03-04T06:00:00");
  });

  test("gives no nearest item for an empty day", () => {
    expect(nearestItem([], 100)).toBeUndefined();
  });

  test("builds the file path from the item's date with the name encoded", () => {
    expect(itemUrl({ ...image("08:00:00"), name: "cam 1#.jpg" })).toBe("/footage/2030/03/04/cam%201%23.jpg");
  });

  test("formats a length as minutes and seconds, or with hours from an hour on", () => {
    expect(formatLength(90)).toBe("1:30");
    expect(formatLength(8045)).toBe("2:14:05");
  });

  test("describes an item with its time and, for a video, its length", () => {
    expect(describeItem(video("06:12:20", 42))).toBe("Video, 06:12:20, 0:42");
    expect(describeItem(video("06:12:20", null))).toBe("Video, 06:12:20");
    expect(describeItem(image("06:12:04"))).toBe("Image, 06:12:04");
  });

  test("groups sorted items by hour", () => {
    const groups = groupByHour(sortItems([image("06:12:04"), video("06:57:53"), image("08:00:00")]));

    expect(groups.map((group) => [group.label, group.items.length])).toEqual([
      ["06:00", 2],
      ["08:00", 1],
    ]);
  });

  test("summarises a day as its counts of videos and images, with singular and missing kinds", () => {
    expect(summariseItems([video("06:00:00"), video("07:00:00"), image("08:00:00")])).toBe("2 videos, 1 image");
    expect(summariseItems([image("08:00:00")])).toBe("1 image");
    expect(summariseItems([video("08:00:00")])).toBe("1 video");
  });

  test("summarises a day with no items as No footage", () => {
    expect(summariseItems([])).toBe("No footage");
  });
});
