import { fireEvent, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, test, vi } from "vitest";
import { readComponentCss } from "../components/cssRules";
import { readTokens } from "../styles/tokens-parse";
import { renderCameraDay, sizeTrack, stubCameraServer } from "../test/cameraDay";
import { setViewportWidth } from "../test/mockViewport";
import { DAY_ITEMS, image, video } from "./cameraFixtures";
import { CameraDay } from "./CameraDay";

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  setViewportWidth(1280);
});

const track = () => screen.getByRole("group", { name: /^Day timeline from 00:00 to 24:00/ });

describe("the camera timeline", () => {
  test("draws a video as a bar at its time and as wide as its length", async () => {
    stubCameraServer(DAY_ITEMS);
    renderCameraDay();

    const bar = await screen.findByRole("button", { name: "Video at 06:57:53, length 1:30" });

    // 06:57:53 is 25073 s of 86400 s; 90 s is a little over a tenth of a percent.
    expect(bar).toHaveStyle({ left: "29.020%", width: "0.104%" });
  });

  test("draws an image as a dot at its time", async () => {
    stubCameraServer(DAY_ITEMS);
    renderCameraDay();

    const dot = await screen.findByRole("button", { name: "Image at 08:00:00" });

    expect(dot).toHaveStyle({ left: "33.333%" });
    expect(dot).toHaveClass("camera-timeline__image");
  });

  test("gives a video of unknown length no width of its own, so the 6 px minimum of the stylesheet applies", async () => {
    stubCameraServer(DAY_ITEMS);
    renderCameraDay();

    const bar = await screen.findByRole("button", { name: "Video at 08:15:30" });

    expect(bar).toHaveStyle({ width: "0.000%" });
    expect(readComponentCss("../views/CameraTimeline")).toMatch(/\.camera-timeline__video\s*\{[^}]*min-width:\s*var\(--camera-bar-min-w\)/);
    expect(readTokens().light["--camera-bar-min-w"]).toBe("6px");
  });

  test("shows the now line and its time on today only", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date(2030, 2, 4, 15, 10, 30));
    stubCameraServer(DAY_ITEMS);
    renderCameraDay();

    await screen.findByRole("button", { name: "Image at 08:00:00" });

    expect(screen.getByTestId("camera-now")).toHaveStyle({ left: "63.194%" });
    expect(screen.getByText("Now 15:10")).toBeInTheDocument();
  });

  test("shows no now line on another day", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date(2030, 2, 5, 15, 10));
    stubCameraServer(DAY_ITEMS);
    renderCameraDay();

    await screen.findByRole("button", { name: "Image at 08:00:00" });

    expect(screen.queryByTestId("camera-now")).toBeNull();
    expect(screen.queryByText(/^Now /)).toBeNull();
  });

  test("picks the nearest item when the timeline is pressed", async () => {
    stubCameraServer(DAY_ITEMS);
    renderCameraDay();
    await screen.findByRole("button", { name: "Image at 12:00:00" });
    sizeTrack(track());

    // 740 px is 12:20.
    fireEvent.click(track(), { clientX: 740 });

    expect(screen.getByRole("button", { name: "Image at 12:00:00" })).toHaveAttribute("aria-current", "true");
    expect(screen.getByRole("button", { name: "Image at 08:00:00" })).not.toHaveAttribute("aria-current");
  });

  test("picks the earlier item when a press is exactly between two", async () => {
    stubCameraServer([image("06:00:00"), image("08:00:00")]);
    renderCameraDay();
    await screen.findByRole("button", { name: "Image at 06:00:00" });
    sizeTrack(track());

    // 420 px is 07:00, two hours from each.
    fireEvent.click(track(), { clientX: 420 });

    expect(screen.getByRole("button", { name: "Image at 06:00:00" })).toHaveAttribute("aria-current", "true");
  });

  test("picks the later item when a press is nearer to it", async () => {
    stubCameraServer([image("06:00:00"), image("08:00:00")]);
    renderCameraDay();
    await screen.findByRole("button", { name: "Image at 06:00:00" });
    sizeTrack(track());

    fireEvent.click(track(), { clientX: 421 });

    expect(screen.getByRole("button", { name: "Image at 08:00:00" })).toHaveAttribute("aria-current", "true");
  });

  test("picks a bar or a dot with the keyboard", async () => {
    stubCameraServer([video("09:00:00", 60), image("10:00:00")]);
    renderCameraDay();
    const bar = await screen.findByRole("button", { name: "Video at 09:00:00, length 1:00" });

    bar.focus();
    await userEvent.keyboard("{Enter}");

    expect(bar).toHaveAttribute("aria-current", "true");
  });

  test("picks the item that is pressed, not the nearest to the press", async () => {
    stubCameraServer(DAY_ITEMS);
    renderCameraDay();
    await screen.findByRole("button", { name: "Image at 06:12:04" });

    await userEvent.click(screen.getByRole("button", { name: "Image at 06:12:04" }));

    expect(screen.getByRole("button", { name: "Image at 06:12:04" })).toHaveAttribute("aria-current", "true");
  });

  test("clears the pick when the date changes", async () => {
    stubCameraServer(DAY_ITEMS);
    const { rerender } = renderCameraDay();
    await userEvent.click(await screen.findByRole("button", { name: "Image at 08:00:00" }));
    expect(screen.getByRole("button", { name: "Image at 08:00:00" })).toHaveAttribute("aria-current", "true");

    rerender(<CameraDay date={new Date(2030, 2, 5)} />);
    rerender(<CameraDay date={new Date(2030, 2, 4)} />);

    expect(await screen.findByRole("button", { name: "Image at 08:00:00" })).not.toHaveAttribute("aria-current");
  });

  test("uses a shorter axis on a phone", async () => {
    setViewportWidth(390);
    stubCameraServer(DAY_ITEMS);
    renderCameraDay();
    await screen.findByRole("button", { name: "Image at 08:00:00" });

    expect(track().className).toContain("camera-timeline__track--compact");
  });
});
