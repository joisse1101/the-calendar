import type { CameraItem } from "@calendar/shared";
import { act, renderHook, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createMockServer, type MockServer } from "../api/mockServer";
import { useCameraDays } from "./useCameraDays";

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

describe("useCameraDays", () => {
  it("is unknown first and then lists the dates with footage", async () => {
    server.setCamera({ items: { [DAY]: [clip], [NEXT_DAY]: [still], "2030-04-01": [clip] } });
    const release = server.stallCameraNext();

    const { result } = renderHook(() => useCameraDays("2030-03-01", "2030-03-31"));
    expect(result.current).toMatchObject({ feed: "unknown", status: "loading" });

    release();
    await waitFor(() => expect(result.current.status).toBe("loaded"));
    expect(result.current.feed).toBe("on");
    expect([...result.current.days]).toEqual([DAY, NEXT_DAY]);
  });

  it("is off, and asks no more, when no feed is configured", async () => {
    const { result, rerender } = renderHook(({ from, to }) => useCameraDays(from, to), {
      initialProps: { from: "2030-03-01", to: "2030-03-31" },
    });
    await waitFor(() => expect(result.current.feed).toBe("off"));

    rerender({ from: "2030-04-01", to: "2030-04-30" });

    expect(result.current.days.size).toBe(0);
    expect(server.cameraRequests()).toHaveLength(1);
  });

  it("counts an unreadable feed as on", async () => {
    server.setCamera("unreadable");

    const { result } = renderHook(() => useCameraDays("2030-03-01", "2030-03-31"));

    await waitFor(() => expect(result.current.status).toBe("unreadable"));
    expect(result.current.feed).toBe("on");
  });

  it("stays unknown when the server cannot be reached", async () => {
    server.failCameraNext("network");

    const { result } = renderHook(() => useCameraDays("2030-03-01", "2030-03-31"));

    await waitFor(() => expect(result.current.status).toBe("offline"));
    expect(result.current.feed).toBe("unknown");
  });

  it("keeps the feed on when a later range cannot be read", async () => {
    server.setCamera({ items: { [DAY]: [clip] } });
    const { result, rerender } = renderHook(({ from, to }) => useCameraDays(from, to), {
      initialProps: { from: "2030-03-01", to: "2030-03-31" },
    });
    await waitFor(() => expect(result.current.status).toBe("loaded"));
    server.failCameraNext("network");

    rerender({ from: "2030-04-01", to: "2030-04-30" });

    await waitFor(() => expect(result.current.status).toBe("offline"));
    expect(result.current.feed).toBe("on");
  });
});
