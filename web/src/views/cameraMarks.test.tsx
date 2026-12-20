import type { CameraItem } from "@calendar/shared";
import { render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { createMockServer, type MockServer } from "../api/mockServer";
import { setViewportWidth } from "../test/mockViewport";
import { TestSession } from "../test/session";
import { CalendarPage } from "./CalendarPage";

const photo = (date: string): CameraItem => ({ name: `cam_${date.replaceAll("-", "")}090000.jpg`, kind: "image", time: `${date}T09:00:00`, lengthSeconds: null });

/** The marks on days, not the one inside the key line. */
const dayMarks = () => document.querySelectorAll(":not(.camera-key-line) > .camera-mark");
const KEY_LINE = /A day with this mark has camera footage\./;
const MARKED_DAYS = ["2030-02-25", "2030-03-06", "2030-04-02"];

let server: MockServer;

beforeEach(() => {
  window.history.replaceState(null, "", "/");
  server = createMockServer([]);
  server.setCamera({ items: Object.fromEntries(MARKED_DAYS.map((day) => [day, [photo(day)]])) });
  vi.stubGlobal("fetch", server.fetch);
});

afterEach(() => {
  vi.unstubAllGlobals();
  setViewportWidth(1280);
});

function renderPage(view: "month" | "week") {
  render(<CalendarPage initialDate={new Date(2030, 2, 6)} initialView={view} />, { wrapper: TestSession });
}

describe("camera marks in the Month view", () => {
  test("marks only the days with footage, including a day of a neighbouring month in the grid", async () => {
    renderPage("month");

    const marked = await screen.findAllByRole("gridcell", { name: /, camera footage$/ });
    expect(marked.map((cell) => cell.getAttribute("aria-label"))).toEqual([
      "Monday, February 25, 2030, camera footage",
      "Wednesday, March 6, 2030, camera footage",
    ]);
    // The grid ends on Sunday 31 March, so the footage of 2 April is outside it and marks nothing.
    expect(screen.getAllByRole("gridcell")).toHaveLength(35);
    expect(screen.getByRole("gridcell", { name: "Thursday, March 7, 2030" })).toBeInTheDocument();
    expect(dayMarks()).toHaveLength(2);
  });

  test("shows the key line while the feed is on, even for a month without footage", async () => {
    renderPage("month");

    expect(await screen.findByText(KEY_LINE)).toBeInTheDocument();
  });

  test("says the selected day has footage in its heading line", async () => {
    renderPage("month");

    expect(await screen.findByText("Nothing planned, camera footage")).toBeInTheDocument();
  });
});

describe("camera marks in the Week view", () => {
  test("marks only the days with footage and names their date button", async () => {
    renderPage("week");

    const button = await screen.findByRole("button", { name: "Wednesday, March 6, 2030, camera footage" });
    expect(within(button.closest("h3") as HTMLElement).getByText("6")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Thursday, March 7, 2030" })).toBeInTheDocument();
    expect(screen.getAllByRole("button", { name: /, camera footage$/ })).toHaveLength(1);
    expect(dayMarks()).toHaveLength(1);
    expect(screen.getByText(KEY_LINE)).toBeInTheDocument();
  });

  test("marks the days of the week that is shown, not of another", async () => {
    render(<CalendarPage initialDate={new Date(2030, 3, 2)} initialView="week" />, { wrapper: TestSession });

    expect(await screen.findByRole("button", { name: "Tuesday, April 2, 2030, camera footage" })).toBeInTheDocument();
    expect(screen.getAllByRole("button", { name: /, camera footage$/ })).toHaveLength(1);
  });
});

describe("no camera, no marks", () => {
  test("Month shows no mark and no key line when no feed is configured", async () => {
    server.setCamera("off");
    renderPage("month");
    await screen.findByRole("grid", { name: "March 2030" });
    await waitFor(() => expect(server.cameraRequests()).toHaveLength(1));

    expect(document.querySelector(".camera-mark")).toBeNull();
    expect(screen.queryByText(KEY_LINE)).toBeNull();
    expect(screen.queryByRole("gridcell", { name: /camera footage/ })).toBeNull();
  });

  test("Week shows no mark and no key line when no feed is configured", async () => {
    server.setCamera("off");
    renderPage("week");
    await screen.findByRole("button", { name: "Wednesday, March 6, 2030" });
    await waitFor(() => expect(server.cameraRequests()).toHaveLength(1));

    expect(document.querySelector(".camera-mark")).toBeNull();
    expect(screen.queryByText(KEY_LINE)).toBeNull();
  });

  test("shows no mark and no key line before the feed has answered", async () => {
    const release = server.stallCameraNext();
    renderPage("month");
    await screen.findByRole("grid", { name: "March 2030" });

    expect(document.querySelector(".camera-mark")).toBeNull();
    expect(screen.queryByText(KEY_LINE)).toBeNull();

    release();
    expect(await screen.findByText(KEY_LINE)).toBeInTheDocument();
  });

  test("Day view has no key line", async () => {
    render(<CalendarPage initialDate={new Date(2030, 2, 6)} initialView="day" />, { wrapper: TestSession });
    await screen.findByRole("radio", { name: "Camera" });

    expect(screen.queryByText(KEY_LINE)).toBeNull();
  });
});

describe("camera marks on a phone", () => {
  beforeEach(() => {
    setViewportWidth(390);
  });

  test("marks the day buttons of days with footage and shows the short key line", async () => {
    renderPage("month");

    expect(await screen.findByRole("button", { name: "Wednesday, March 6, 2030, camera footage" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Monday, February 25, 2030, camera footage" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Thursday, March 7, 2030" })).toBeInTheDocument();
    expect(dayMarks()).toHaveLength(2);
    expect(screen.getByText("A day with this mark has camera footage.")).toBeInTheDocument();
  });

  test("shows no mark and no key line when no feed is configured", async () => {
    server.setCamera("off");
    renderPage("month");
    await screen.findByRole("grid", { name: "March 2030" });
    await waitFor(() => expect(server.cameraRequests()).toHaveLength(1));

    expect(document.querySelector(".camera-mark")).toBeNull();
    expect(screen.queryByText(KEY_LINE)).toBeNull();
  });
});
