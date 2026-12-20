import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { createMockServer, type MockServer } from "../api/mockServer";
import { OFFLINE_MESSAGE } from "../components";
import { renderCameraDay, stubCameraServer } from "../test/cameraDay";
import { setViewportWidth } from "../test/mockViewport";
import { TestSession } from "../test/session";
import { CalendarPage } from "./CalendarPage";
import { CAMERA_DAY, CAMERA_DAY_KEY, DAY_ITEMS } from "./cameraFixtures";
import { CameraDay } from "./CameraDay";

afterEach(() => {
  vi.unstubAllGlobals();
  setViewportWidth(1280);
});

const itemRequests = (server: MockServer) => server.cameraRequests().filter((request) => request.includes("/api/camera/items"));

describe("the camera day while loading", () => {
  test("says it is loading, draws placeholders and keeps the day heading", async () => {
    const server = stubCameraServer(DAY_ITEMS);
    const release = server.stallCameraNext();
    renderCameraDay();

    expect(await screen.findByText("Loading camera footage")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Camera on Monday, March 4, 2030" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /^(Image|Video) at / })).toBeNull();
    expect(screen.queryByRole("button", { name: "Previous item" })).toBeNull();

    release();

    expect(await screen.findByRole("button", { name: "Image at 08:00:00" })).toBeInTheDocument();
    expect(screen.queryByText("Loading camera footage")).toBeNull();
  });
});

describe("the camera day's header slot", () => {
  const renderWithLead = () => render(<CameraDay date={CAMERA_DAY} lead={(summary) => <p data-testid="lead">{summary ?? "empty"}</p>} />);

  test("says Loading while the day is read, then what it holds", async () => {
    const server = stubCameraServer(DAY_ITEMS);
    const release = server.stallCameraNext();
    renderWithLead();

    expect(await screen.findByTestId("lead")).toHaveTextContent("Loading");
    release();
    await screen.findByRole("button", { name: "Image at 08:00:00" });
    expect(screen.getByTestId("lead")).not.toHaveTextContent("Loading");
  });

  test("says Feed folder unreadable when the folder cannot be read", async () => {
    const server = stubCameraServer(DAY_ITEMS);
    server.setCamera("unreadable");
    renderWithLead();

    await screen.findByRole("alert");
    expect(screen.getByTestId("lead")).toHaveTextContent("Feed folder unreadable");
  });
});

describe("the camera day without footage", () => {
  test("shows an empty message and an empty timeline", async () => {
    stubCameraServer([]);
    renderCameraDay();

    expect(await screen.findByText("No camera footage for 4 March.")).toBeInTheDocument();
    expect(screen.getByText("Footage shows up here when the feed folder has files for this day.")).toBeInTheDocument();
    expect(screen.getByRole("group", { name: /^Day timeline/ })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /^(Image|Video) at / })).toBeNull();
    expect(screen.queryByRole("heading", { name: "Footage by hour" })).toBeNull();
  });
});

describe("the camera day when the feed folder cannot be read", () => {
  test("says so and offers Retry", async () => {
    const server = stubCameraServer(DAY_ITEMS);
    server.setCamera("unreadable");
    renderCameraDay();

    expect(await screen.findByRole("alert")).toHaveTextContent("Can't read the feed folder. Check that it is available and try again.");
    expect(screen.getByRole("button", { name: "Retry" })).toBeInTheDocument();
  });

  test("Retry reads the day again and shows what is there now", async () => {
    const server = stubCameraServer(DAY_ITEMS);
    server.setCamera("unreadable");
    renderCameraDay();
    await userEvent.click(await screen.findByRole("button", { name: "Retry" }));
    await screen.findByRole("button", { name: "Retry" });
    expect(itemRequests(server)).toHaveLength(2);

    server.setCamera({ items: { [CAMERA_DAY_KEY]: DAY_ITEMS } });
    await userEvent.click(screen.getByRole("button", { name: "Retry" }));

    expect(await screen.findByRole("button", { name: "Image at 08:00:00" })).toBeInTheDocument();
    expect(itemRequests(server)).toHaveLength(3);
    expect(itemRequests(server).every((request) => request === `GET /api/camera/items?date=${CAMERA_DAY_KEY}`)).toBe(true);
  });
});

describe("the camera day when the server answers with a failure", () => {
  test("says the footage could not be loaded and Retry reads the day again", async () => {
    const server = stubCameraServer(DAY_ITEMS);
    server.failCameraNext(500);
    renderCameraDay();

    expect(await screen.findByRole("alert")).toHaveTextContent("Could not load camera footage:");

    await userEvent.click(screen.getByRole("button", { name: "Retry" }));

    expect(await screen.findByRole("button", { name: "Image at 08:00:00" })).toBeInTheDocument();
    expect(itemRequests(server)).toHaveLength(2);
  });
});

describe("the camera day when the server cannot be reached", () => {
  test("says the footage cannot be loaded and reads again when the browser comes back online", async () => {
    const server = stubCameraServer(DAY_ITEMS);
    server.failCameraNext("network");
    renderCameraDay();

    expect(await screen.findByText("Camera footage cannot be loaded while the server is unreachable.")).toBeInTheDocument();

    window.dispatchEvent(new Event("online"));

    expect(await screen.findByRole("button", { name: "Image at 08:00:00" })).toBeInTheDocument();
    expect(itemRequests(server)).toHaveLength(2);
  });
});

describe("the camera day inside the calendar page", () => {
  let server: MockServer;

  beforeEach(() => {
    window.history.replaceState(null, "", "/");
    server = createMockServer();
    server.setCamera({ items: { [CAMERA_DAY_KEY]: DAY_ITEMS } });
    vi.stubGlobal("fetch", server.fetch);
  });

  async function openCamera() {
    render(<CalendarPage initialDate={new Date(2030, 2, 4)} initialView="day" />, { wrapper: TestSession });
    await userEvent.click(await screen.findByRole("radio", { name: "Camera" }));
    await screen.findByRole("button", { name: "Image at 08:00:00" });
  }

  test("shows the offline banner over the camera day and keeps the day arrows and the switch working", async () => {
    await openCamera();
    server.failNext("network");
    server.failCameraNext("network");
    server.failCameraNext("network");

    await userEvent.click(screen.getByRole("button", { name: "Next" }));

    expect(await screen.findByText(OFFLINE_MESSAGE)).toBeInTheDocument();
    expect(screen.getByRole("radio", { name: "Camera" })).toBeChecked();
    expect(screen.getByRole("heading", { name: "5 March 2030", level: 1 })).toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: "Previous" }));

    expect(screen.getByRole("heading", { name: "4 March 2030", level: 1 })).toBeInTheDocument();
    expect(await screen.findByRole("button", { name: "Image at 08:00:00" })).toBeInTheDocument();
  });

  test("the banner's Retry reads the camera day again", async () => {
    await openCamera();
    server.failNext("network");
    server.failCameraNext("network");
    server.failCameraNext("network");
    await userEvent.click(screen.getByRole("button", { name: "Next" }));
    await screen.findByText("Camera footage cannot be loaded while the server is unreachable.");
    const before = itemRequests(server).length;

    await userEvent.click(within(screen.getByRole("alert")).getByRole("button", { name: "Retry" }));

    await waitFor(() => expect(itemRequests(server).length).toBeGreaterThan(before));
    expect(await screen.findByText("No camera footage for 5 March.")).toBeInTheDocument();
    expect(screen.queryByText(OFFLINE_MESSAGE)).toBeNull();
  });

  test("keeps Previous and Next working in the empty state", async () => {
    await openCamera();

    await userEvent.click(screen.getByRole("button", { name: "Next" }));

    expect(await screen.findByText("No camera footage for 5 March.")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Previous" }));
    expect(await screen.findByRole("button", { name: "Image at 08:00:00" })).toBeInTheDocument();
  });

  test("keeps Previous and Next working when the feed folder cannot be read", async () => {
    await openCamera();
    server.setCamera("unreadable");

    await userEvent.click(screen.getByRole("button", { name: "Next" }));

    expect(await screen.findByText(/Can't read the feed folder/)).toBeInTheDocument();
    server.setCamera({ items: { [CAMERA_DAY_KEY]: DAY_ITEMS } });
    await userEvent.click(screen.getByRole("button", { name: "Previous" }));
    expect(await screen.findByRole("button", { name: "Image at 08:00:00" })).toBeInTheDocument();
  });

  test("stacks the timeline, the viewer and the thumbnails on a phone", async () => {
    setViewportWidth(390);
    render(<CalendarPage initialDate={new Date(2030, 2, 4)} initialView="month" />, { wrapper: TestSession });
    await userEvent.click(await screen.findByRole("radio", { name: "Camera" }));
    await screen.findByRole("button", { name: "Image at 08:00:00" });

    const regions = screen.getAllByRole("region").map((region) => region.getAttribute("aria-label") ?? region.getAttribute("aria-labelledby"));

    expect(regions).toEqual(expect.arrayContaining(["camera-timeline-title", "Viewer", "camera-thumbs-title"]));
    expect(screen.getByRole("group", { name: /^Day timeline/ }).className).toContain("compact");
  });
});
