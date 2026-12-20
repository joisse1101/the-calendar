import type { CameraItem } from "@calendar/shared";
import { act, renderHook, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createMockServer, type MockServer } from "../api/mockServer";
import { useCameraDay } from "./useCameraDay";

const DAY = "2030-03-04";
const NEXT_DAY = "2030-03-05";
const clip: CameraItem = { name: "cam_20300304090000.mp4", kind: "video", time: "2030-03-04T09:00:00", lengthSeconds: 30 };
const still: CameraItem = { name: "cam_20300305101500.jpg", kind: "image", time: "2030-03-05T10:15:00", lengthSeconds: null };

let server: MockServer;

beforeEach(() => {
  server = createMockServer();
  vi.stubGlobal("fetch", server.fetch);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("useCameraDay", () => {
  it("is loading first and then returns the items", async () => {
    server.setCamera({ items: { [DAY]: [clip] } });
    const release = server.stallCameraNext();

    const { result } = renderHook(() => useCameraDay(DAY));
    expect(result.current.status).toBe("loading");

    release();
    await waitFor(() => expect(result.current.status).toBe("loaded"));
    expect(result.current).toMatchObject({ items: [clip] });
  });

  it("is loaded with no items for a day without footage", async () => {
    server.setCamera({ items: {} });

    const { result } = renderHook(() => useCameraDay(DAY));

    await waitFor(() => expect(result.current.status).toBe("loaded"));
    expect(result.current).toMatchObject({ items: [] });
  });

  it("is off when no feed is configured", async () => {
    const { result } = renderHook(() => useCameraDay(DAY));

    await waitFor(() => expect(result.current.status).toBe("off"));
  });

  it("is unreadable when the feed folder cannot be read, and retry reads the day again", async () => {
    server.setCamera("unreadable");
    const { result } = renderHook(() => useCameraDay(DAY));
    await waitFor(() => expect(result.current.status).toBe("unreadable"));
    server.setCamera({ items: { [DAY]: [clip] } });

    act(() => result.current.retry());
    expect(result.current.status).toBe("loading");

    await waitFor(() => expect(result.current.status).toBe("loaded"));
    expect(server.cameraRequests()).toHaveLength(2);
  });

  it("is offline when the server cannot be reached, and retry recovers", async () => {
    server.setCamera({ items: { [DAY]: [clip] } });
    server.failCameraNext("network");
    const { result } = renderHook(() => useCameraDay(DAY));
    await waitFor(() => expect(result.current.status).toBe("offline"));

    act(() => result.current.retry());

    await waitFor(() => expect(result.current.status).toBe("loaded"));
  });

  it("reports another failure as an error", async () => {
    server.failCameraNext(500);

    const { result } = renderHook(() => useCameraDay(DAY));

    await waitFor(() => expect(result.current.status).toBe("error"));
    expect(result.current).toMatchObject({ error: { status: 500 } });
  });

  it("reads the new date when it changes and shows loading until it answers", async () => {
    server.setCamera({ items: { [DAY]: [clip], [NEXT_DAY]: [still] } });
    const { result, rerender } = renderHook((date) => useCameraDay(date), { initialProps: DAY });
    await waitFor(() => expect(result.current.status).toBe("loaded"));
    server.stallCameraNext();

    rerender(NEXT_DAY);

    expect(result.current.status).toBe("loading");
  });

  it("drops the answer of an earlier date that arrives late", async () => {
    server.setCamera({ items: { [DAY]: [clip], [NEXT_DAY]: [still] } });
    const releaseFirst = server.stallCameraNext();
    const { result, rerender } = renderHook((date) => useCameraDay(date), { initialProps: DAY });
    rerender(NEXT_DAY);
    await waitFor(() => expect(result.current).toMatchObject({ status: "loaded", items: [still] }));

    await act(async () => {
      releaseFirst();
      await new Promise((resolve) => setTimeout(resolve, 0));
    });

    expect(result.current).toMatchObject({ status: "loaded", items: [still] });
  });
});
