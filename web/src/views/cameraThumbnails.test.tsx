import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, test, vi } from "vitest";
import { hasCoarseTarget, readComponentCss } from "../components/cssRules";
import { renderCameraDay, stubCameraServer } from "../test/cameraDay";
import { DAY_ITEMS, image } from "./cameraFixtures";

afterEach(() => {
  vi.unstubAllGlobals();
});

async function renderDay(items = DAY_ITEMS) {
  stubCameraServer(items);
  const view = renderCameraDay();
  await screen.findByRole("heading", { name: "Footage by hour" });
  return view;
}

const thumbnails = () => screen.getByRole("region", { name: "Footage by hour" });
const thumb = (name: string) => within(thumbnails()).getByRole("button", { name });
const queryThumb = (name: string) => within(thumbnails()).queryByRole("button", { name });

describe("the camera thumbnails", () => {
  test("group the day's items by hour, with the number of items in each hour", async () => {
    await renderDay();

    const hours = screen.getAllByRole("heading", { level: 4 });

    expect(hours.map((hour) => hour.textContent)).toEqual(["06:002 items", "08:002 items", "12:001 item"]);
    const sixOClock = hours[0].closest("li") as HTMLElement;
    expect(within(sixOClock).getAllByRole("button").map((button) => button.getAttribute("aria-label"))).toEqual([
      "Image, 06:12:04",
      "Video, 06:57:53, 1:30",
    ]);
  });

  test("show an image as a lazy picture of its file and a video as a tile with its length", async () => {
    await renderDay();

    const picture = thumb("Image, 06:12:04").querySelector("img");
    expect(picture).toHaveAttribute("src", "/footage/2030/03/04/cam_20300304061204.jpg");
    expect(picture).toHaveAttribute("loading", "lazy");
    expect(within(thumb("Video, 06:57:53, 1:30")).getByText("1:30")).toBeInTheDocument();
    expect(thumb("Video, 06:57:53, 1:30").querySelector("img")).toBeNull();
  });

  test("count each kind in the filter, with All chosen", async () => {
    await renderDay();

    expect(screen.getByRole("radio", { name: "All 5" })).toBeChecked();
    expect(screen.getByRole("radio", { name: "Videos 2" })).not.toBeChecked();
    expect(screen.getByRole("radio", { name: "Images 3" })).not.toBeChecked();
    expect(screen.getByRole("radiogroup", { name: "Footage type" })).toBeInTheDocument();
  });

  test("list only the videos when Videos is chosen, and leave the timeline alone", async () => {
    await renderDay();

    await userEvent.click(screen.getByRole("radio", { name: "Videos 2" }));

    expect(thumb("Video, 06:57:53, 1:30")).toBeInTheDocument();
    expect(thumb("Video, 08:15:30")).toBeInTheDocument();
    expect(queryThumb("Image, 06:12:04")).toBeNull();
    expect(screen.getAllByRole("heading", { level: 4 }).map((hour) => hour.textContent)).toEqual(["06:001 item", "08:001 item"]);
    expect(screen.getByRole("button", { name: "Image at 12:00:00" })).toBeInTheDocument();
  });

  test("list only the images when Images is chosen, and everything again with All", async () => {
    await renderDay();

    await userEvent.click(screen.getByRole("radio", { name: "Images 3" }));

    expect(queryThumb("Video, 06:57:53, 1:30")).toBeNull();
    expect(thumb("Image, 12:00:00")).toBeInTheDocument();

    await userEvent.click(screen.getByRole("radio", { name: "All 5" }));

    expect(thumb("Video, 06:57:53, 1:30")).toBeInTheDocument();
  });

  test("disable a filter that would show nothing", async () => {
    await renderDay([image("09:00:00")]);

    expect(screen.getByRole("radio", { name: "Videos 0" })).toBeDisabled();
    expect(screen.getByRole("radio", { name: "Images 1" })).toBeEnabled();
  });

  test("pick the item that is chosen, in the viewer and on the timeline", async () => {
    await renderDay();

    await userEvent.click(thumb("Image, 08:00:00"));

    expect(thumb("Image, 08:00:00")).toHaveAttribute("aria-current", "true");
    expect(screen.getByRole("button", { name: "Image at 08:00:00" })).toHaveAttribute("aria-current", "true");
    expect(screen.getByRole("img", { name: "Image, 08:00:00" })).toBeInTheDocument();
  });

  test("do not narrow Previous and Next: stepping goes through all the day's items", async () => {
    await renderDay();
    await userEvent.click(screen.getByRole("radio", { name: "Videos 2" }));
    await userEvent.click(thumb("Video, 06:57:53, 1:30"));

    await userEvent.click(screen.getByRole("button", { name: "Next item" }));

    expect(screen.getByRole("img", { name: "Image, 08:00:00" })).toBeInTheDocument();
  });

  test("take the 44 px tap size on a touch screen", () => {
    expect(hasCoarseTarget(readComponentCss("../views/CameraThumbnails"), ".camera-thumbs__thumb")).toBe(true);
  });
});
