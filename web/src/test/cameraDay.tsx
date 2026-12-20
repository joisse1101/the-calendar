import type { CameraItem } from "@calendar/shared";
import { render } from "@testing-library/react";
import { vi } from "vitest";
import { createMockServer, type MockServer } from "../api/mockServer";
import { CAMERA_DAY, CAMERA_DAY_KEY } from "../views/cameraFixtures";
import { CameraDay } from "../views/CameraDay";

/** A mock server whose camera holds `items` on the camera test day, answering the page's fetch. */
export function stubCameraServer(items: CameraItem[]): MockServer {
  const server = createMockServer();
  server.setCamera({ items: { [CAMERA_DAY_KEY]: items } });
  vi.stubGlobal("fetch", server.fetch);
  return server;
}

/** Renders the camera day of the test day. */
export function renderCameraDay(date: Date = CAMERA_DAY) {
  return render(<CameraDay date={date} />);
}

/** Makes a timeline track 1440 px wide from the left edge, so 1 px is one minute of the day. */
export function sizeTrack(track: HTMLElement): void {
  vi.spyOn(track, "getBoundingClientRect").mockReturnValue({
    left: 0,
    top: 0,
    right: 1440,
    bottom: 72,
    width: 1440,
    height: 72,
    x: 0,
    y: 0,
    toJSON: () => ({}),
  });
}
