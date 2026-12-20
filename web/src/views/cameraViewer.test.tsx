import { fireEvent, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { renderCameraDay, stubCameraServer } from "../test/cameraDay";
import { DAY_ITEMS, image } from "./cameraFixtures";

const FIRST = "That is the first item of the day";
const LAST = "That is the last item of the day";

let isPaused = true;
let play: ReturnType<typeof vi.spyOn>;
let pause: ReturnType<typeof vi.spyOn>;

beforeEach(() => {
  isPaused = true;
  play = vi.spyOn(HTMLMediaElement.prototype, "play").mockImplementation(() => {
    isPaused = false;
    return Promise.resolve();
  });
  pause = vi.spyOn(HTMLMediaElement.prototype, "pause").mockImplementation(() => {
    isPaused = true;
  });
  vi.spyOn(HTMLMediaElement.prototype, "paused", "get").mockImplementation(() => isPaused);
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

const previous = () => screen.getByRole("button", { name: "Previous item" });
const next = () => screen.getByRole("button", { name: "Next item" });
const pickOnTimeline = (name: string) => userEvent.click(screen.getByRole("button", { name: new RegExp(`^${name}`) }));
const isPicked = (name: string) => expect(screen.getByRole("button", { name: new RegExp(`^${name}`) })).toHaveAttribute("aria-current", "true");

async function renderDay(items = DAY_ITEMS) {
  stubCameraServer(items);
  const view = renderCameraDay();
  await screen.findAllByRole("button", { name: /^(Image|Video) at / });
  return view;
}

describe("the camera viewer", () => {
  test("shows a placeholder and disables Previous and Next while nothing is picked", async () => {
    const { container } = await renderDay();

    expect(screen.getByText("Pick a time on the timeline")).toBeInTheDocument();
    expect(screen.getByText("Nothing picked")).toBeInTheDocument();
    expect(container.querySelector("video, img.camera-viewer__media")).toBeNull();
    expect(previous()).toBeDisabled();
    expect(next()).toBeDisabled();
    expect(screen.getByText("Item - of 5.", { exact: false })).toBeInTheDocument();
  });

  test("plays a picked video in a player with controls, from its file in the footage folder", async () => {
    const { container } = await renderDay();

    await pickOnTimeline("Video at 06:57:53");

    const player = container.querySelector("video");
    expect(player).toHaveAttribute("src", "/footage/2030/03/04/cam_20300304065753.mp4");
    expect(player).toHaveAttribute("controls");
    expect(screen.getByText("cam_20300304065753.mp4")).toBeInTheDocument();
    expect(screen.getByText("Length 1:30")).toBeInTheDocument();
    expect(screen.getByText("Item 2 of 5.", { exact: false })).toBeInTheDocument();
  });

  test("shows a picked image in a picture", async () => {
    await renderDay();

    await pickOnTimeline("Image at 08:00:00");

    expect(screen.getByRole("img", { name: "Image, 08:00:00" })).toHaveAttribute("src", "/footage/2030/03/04/cam_20300304080000.jpg");
    expect(screen.getByText("Image", { selector: ".camera-viewer__kind" })).toBeInTheDocument();
  });

  test("steps to the next and the previous item in time order, videos and images together", async () => {
    await renderDay();
    await pickOnTimeline("Video at 06:57:53");

    await userEvent.click(next());
    isPicked("Image at 08:00:00");

    await userEvent.click(previous());
    await userEvent.click(previous());
    isPicked("Image at 06:12:04");
  });

  test("stops at the first item, with Previous disabled and its message", async () => {
    await renderDay();

    await pickOnTimeline("Image at 06:12:04");

    expect(previous()).toBeDisabled();
    expect(screen.getByRole("status")).toHaveTextContent(FIRST);
    expect(screen.getByRole("status")).not.toHaveTextContent(LAST);
  });

  test("stops at the last item, which stays picked, with Next disabled and its message", async () => {
    await renderDay();
    await pickOnTimeline("Image at 12:00:00");

    expect(next()).toBeDisabled();
    expect(screen.getByRole("status")).toHaveTextContent(LAST);

    await userEvent.keyboard("{ArrowRight}");

    isPicked("Image at 12:00:00");
    expect(screen.getByRole("status")).toHaveTextContent(LAST);
  });

  test("says both messages for a day with one item", async () => {
    await renderDay([image("09:00:00")]);

    await pickOnTimeline("Image at 09:00:00");

    expect(screen.getByRole("status")).toHaveTextContent(`${FIRST}${LAST}`);
    expect(previous()).toBeDisabled();
    expect(next()).toBeDisabled();
  });

  test("keeps the focus in the viewer when a press of Next lands on the last item", async () => {
    await renderDay();
    await pickOnTimeline("Video at 08:15:30");

    await userEvent.click(next());

    isPicked("Image at 12:00:00");
    expect(next()).toBeDisabled();
    expect(previous()).toHaveFocus();
  });

  test("steps with the Right and Left keys", async () => {
    await renderDay();
    await pickOnTimeline("Video at 06:57:53");

    await userEvent.keyboard("{ArrowRight}");
    isPicked("Image at 08:00:00");

    await userEvent.keyboard("{ArrowLeft}{ArrowLeft}");
    isPicked("Image at 06:12:04");
  });

  test("leaves the arrow keys to the filter's own radios", async () => {
    await renderDay();
    await pickOnTimeline("Video at 06:57:53");

    screen.getByRole("radio", { name: "All 5" }).focus();
    await userEvent.keyboard("{ArrowRight}");

    isPicked("Video at 06:57:53");
    expect(screen.getByRole("radio", { name: "Videos 2" })).toBeChecked();
  });

  test("plays and pauses a picked video with Space", async () => {
    await renderDay();
    await pickOnTimeline("Video at 06:57:53");
    screen.getByRole("region", { name: /^Camera on/ }).focus();

    await userEvent.keyboard(" ");
    expect(play).toHaveBeenCalledTimes(1);

    await userEvent.keyboard(" ");
    expect(pause).toHaveBeenCalledTimes(1);
  });

  test("leaves Space to a focused button, so a step does not also play", async () => {
    await renderDay();
    await pickOnTimeline("Video at 06:57:53");
    next().focus();

    await userEvent.keyboard(" ");

    expect(play).not.toHaveBeenCalled();
    isPicked("Image at 08:00:00");
  });

  test("ignores Space when an image is picked", async () => {
    await renderDay();
    await pickOnTimeline("Image at 08:00:00");
    screen.getByRole("region", { name: /^Camera on/ }).focus();

    await userEvent.keyboard(" ");

    expect(play).not.toHaveBeenCalled();
  });

  test("says that a file cannot be played, offers it as a download and still steps", async () => {
    const { container } = await renderDay();
    await pickOnTimeline("Video at 06:57:53");

    fireEvent.error(container.querySelector("video") as HTMLVideoElement);

    expect(screen.getByRole("alert")).toHaveTextContent("Can't play this file");
    expect(screen.getByRole("link", { name: "Download file" })).toHaveAttribute("href", "/footage/2030/03/04/cam_20300304065753.mp4");
    await userEvent.click(next());
    isPicked("Image at 08:00:00");
    expect(screen.queryByRole("alert")).toBeNull();
  });
});
