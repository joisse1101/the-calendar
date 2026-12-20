import type { CameraItem } from "@calendar/shared";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { createMockServer, type MockServer } from "../api/mockServer";
import { setViewportWidth } from "../test/mockViewport";
import { TestSession } from "../test/session";
import { CalendarPage } from "./CalendarPage";

const clip: CameraItem = { name: "cam_20300304090000.mp4", kind: "video", time: "2030-03-04T09:00:00", lengthSeconds: 30 };

let server: MockServer;

beforeEach(() => {
  window.history.replaceState(null, "", "/");
  server = createMockServer([{ title: "Standup with alice", start: new Date(2030, 2, 4, 9).toISOString(), end: new Date(2030, 2, 4, 10).toISOString() }]);
  server.setCamera({ items: { "2030-03-04": [clip] } });
  vi.stubGlobal("fetch", server.fetch);
});

afterEach(() => {
  vi.unstubAllGlobals();
  setViewportWidth(1280);
});

function renderDay() {
  render(<CalendarPage initialDate={new Date(2030, 2, 4)} initialView="day" />, { wrapper: TestSession });
}

const eventsRadio = () => screen.findByRole("radio", { name: "Events" });

describe("the Events | Camera switch in the Day view", () => {
  test("shows Events by default, with the day's events and no camera day", async () => {
    renderDay();

    expect(await eventsRadio()).toBeChecked();
    expect(screen.getByRole("radio", { name: "Camera" })).not.toBeChecked();
    expect(screen.getByRole("radiogroup", { name: "Show for this day" })).toBeInTheDocument();
    expect(await screen.findByText("Standup with alice")).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: /^Camera on/ })).toBeNull();
    expect(server.cameraRequests().some((request) => request.includes("/api/camera/items"))).toBe(false);
  });

  test("choosing Camera shows the camera day for the same date and Events brings the events back", async () => {
    renderDay();
    await userEvent.click(await screen.findByRole("radio", { name: "Camera" }));

    expect(screen.getByRole("radio", { name: "Camera" })).toBeChecked();
    expect(await screen.findByRole("heading", { name: "Camera on Monday, March 4, 2030" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "4 March 2030", level: 1 })).toBeInTheDocument();
    expect(screen.queryByText("Standup with alice")).toBeNull();
    await waitFor(() => expect(server.cameraRequests()).toContain("GET /api/camera/items?date=2030-03-04"));

    await userEvent.click(screen.getByRole("radio", { name: "Events" }));

    expect(await screen.findByText("Standup with alice")).toBeInTheDocument();
  });

  test("says what the camera day holds in place of the event count", async () => {
    renderDay();
    expect(await screen.findByText("1 event, camera footage")).toBeInTheDocument();

    await userEvent.click(await screen.findByRole("radio", { name: "Camera" }));

    expect(await screen.findByText("1 video")).toBeInTheDocument();
    expect(screen.queryByText(/^1 event/)).toBeNull();
  });

  test("Previous, Next and Today move the camera day and keep Camera chosen", async () => {
    renderDay();
    await userEvent.click(await screen.findByRole("radio", { name: "Camera" }));
    await screen.findByRole("heading", { name: "Camera on Monday, March 4, 2030" });

    await userEvent.click(screen.getByRole("button", { name: "Next" }));

    expect(await screen.findByRole("heading", { name: "Camera on Tuesday, March 5, 2030" })).toBeInTheDocument();
    expect(screen.getByRole("radio", { name: "Camera" })).toBeChecked();
    await waitFor(() => expect(server.cameraRequests()).toContain("GET /api/camera/items?date=2030-03-05"));

    await userEvent.click(screen.getByRole("button", { name: "Previous" }));
    await userEvent.click(screen.getByRole("button", { name: "Previous" }));
    expect(await screen.findByRole("heading", { name: "Camera on Sunday, March 3, 2030" })).toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: "Today" }));
    const today = new Intl.DateTimeFormat("en-US", { dateStyle: "full" }).format(new Date());
    expect(await screen.findByRole("heading", { name: `Camera on ${today}` })).toBeInTheDocument();
  });

  test("moves between the two options with the arrow keys", async () => {
    renderDay();
    (await eventsRadio()).focus();

    await userEvent.keyboard("{ArrowRight}");

    expect(await screen.findByRole("heading", { name: "Camera on Monday, March 4, 2030" })).toBeInTheDocument();
  });

  test("is hidden, and asks the server once, when no feed is configured", async () => {
    server.setCamera("off");
    renderDay();
    await screen.findByText("Standup with alice");
    await waitFor(() => expect(server.cameraRequests()).toHaveLength(1));

    await userEvent.click(screen.getByRole("button", { name: "Next" }));
    await userEvent.click(screen.getByRole("button", { name: "Previous" }));

    expect(screen.queryByRole("radio", { name: "Camera" })).toBeNull();
    expect(screen.queryByRole("radiogroup", { name: "Show for this day" })).toBeNull();
    expect(server.cameraRequests()).toHaveLength(1);
  });

  test("shows the switch when the feed folder is unreadable, so the reason can be shown", async () => {
    server.setCamera("unreadable");
    renderDay();

    expect(await screen.findByRole("radio", { name: "Camera" })).toBeInTheDocument();
  });

  test("is not shown in the Month view", async () => {
    render(<CalendarPage initialDate={new Date(2030, 2, 4)} initialView="month" />, { wrapper: TestSession });
    await screen.findByRole("grid", { name: "March 2030" });
    await waitFor(() => expect(server.cameraRequests()).toHaveLength(1));

    expect(screen.queryByRole("radio", { name: "Camera" })).toBeNull();
  });

  test("keeps the same switch on a tablet", async () => {
    setViewportWidth(820);
    renderDay();

    expect(await screen.findByRole("radiogroup", { name: "Show for this day" })).toBeInTheDocument();
  });
});

describe("the Events | Camera switch in the phone's day list", () => {
  beforeEach(() => {
    setViewportWidth(390);
  });

  function renderPhone() {
    render(<CalendarPage initialDate={new Date(2030, 2, 4)} initialView="month" />, { wrapper: TestSession });
  }

  test("sits under the selected day, with Events chosen and the day's events listed", async () => {
    renderPhone();

    expect(await eventsRadio()).toBeChecked();
    expect(screen.getByRole("heading", { name: "Monday 4 March", level: 2 })).toBeInTheDocument();
    expect(await screen.findByRole("list", { name: /^Events on / })).toBeInTheDocument();
  });

  test("Camera opens a screen of its own for the same date, with its footage counts and no calendar", async () => {
    renderPhone();
    await userEvent.click(await screen.findByRole("radio", { name: "Camera" }));

    expect(await screen.findByRole("heading", { name: "Camera on Monday, March 4, 2030" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Mon 4 Mar", level: 1 })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Monday 4 March", level: 2 })).toBeInTheDocument();
    expect(await screen.findByText("1 video")).toBeInTheDocument();
    expect(screen.getByRole("radio", { name: "Camera" })).toBeChecked();
    expect(screen.queryByRole("list", { name: /^Events on / })).toBeNull();
    expect(screen.queryByRole("grid")).toBeNull();
    expect(screen.queryByRole("button", { name: /^Add event/ })).toBeNull();
  });

  test("Previous day and Next day move the camera screen by one day and keep Camera", async () => {
    renderPhone();
    await userEvent.click(await screen.findByRole("radio", { name: "Camera" }));
    await screen.findByRole("heading", { name: "Camera on Monday, March 4, 2030" });

    await userEvent.click(screen.getByRole("button", { name: "Next day" }));

    expect(await screen.findByRole("heading", { name: "Camera on Tuesday, March 5, 2030" })).toBeInTheDocument();
    expect(screen.getByRole("radio", { name: "Camera" })).toBeChecked();
    expect(await screen.findByText("No footage")).toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: "Previous day" }));
    await userEvent.click(screen.getByRole("button", { name: "Previous day" }));

    expect(await screen.findByRole("heading", { name: "Camera on Sunday, March 3, 2030" })).toBeInTheDocument();
  });

  test("the back arrow returns to the calendar with Events chosen and the date the camera screen was on", async () => {
    renderPhone();
    await userEvent.click(await screen.findByRole("radio", { name: "Camera" }));
    await userEvent.click(await screen.findByRole("button", { name: "Next day" }));
    await screen.findByRole("heading", { name: "Camera on Tuesday, March 5, 2030" });

    await userEvent.click(screen.getByRole("button", { name: "Back to the calendar" }));

    expect(await screen.findByRole("grid", { name: "March 2030" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Tuesday 5 March", level: 2 })).toBeInTheDocument();
    expect(screen.getByRole("radio", { name: "Events" })).toBeChecked();
    expect(screen.queryByRole("heading", { name: /^Camera on/ })).toBeNull();
    expect(screen.queryByRole("button", { name: "Back to the calendar" })).toBeNull();
  });

  test("choosing Events on the camera screen also returns to the calendar", async () => {
    renderPhone();
    await userEvent.click(await screen.findByRole("radio", { name: "Camera" }));

    await userEvent.click(await screen.findByRole("radio", { name: "Events" }));

    expect(await screen.findByRole("grid", { name: "March 2030" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Monday 4 March", level: 2 })).toBeInTheDocument();
  });

  test("tells the page when the camera screen opens and closes, so the app can hide the tab bar", async () => {
    const onCameraScreenChange = vi.fn();
    render(<CalendarPage initialDate={new Date(2030, 2, 4)} initialView="month" onCameraScreenChange={onCameraScreenChange} />, {
      wrapper: TestSession,
    });
    await userEvent.click(await screen.findByRole("radio", { name: "Camera" }));
    await userEvent.click(await screen.findByRole("button", { name: "Back to the calendar" }));

    expect(onCameraScreenChange.mock.calls.map(([isOpen]) => isOpen)).toEqual([false, true, false]);
  });

  test("is hidden when no feed is configured", async () => {
    server.setCamera("off");
    renderPhone();
    await screen.findByRole("heading", { name: "Monday 4 March", level: 2 });
    await waitFor(() => expect(server.cameraRequests()).toHaveLength(1));

    expect(screen.queryByRole("radio", { name: "Camera" })).toBeNull();
  });
});
