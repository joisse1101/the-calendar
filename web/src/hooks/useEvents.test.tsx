import { act, renderHook, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createMockServer, type MockServer } from "../api/mockServer";
import { useEvents } from "./useEvents";

const RANGE = { from: "2030-01-01T00:00:00.000Z", to: "2030-12-31T23:59:59.000Z" };
const standup = {
  title: "Standup",
  category: "work",
  start: "2030-03-04T09:00:00.000Z",
  end: "2030-03-04T09:15:00.000Z",
};

let server: MockServer;

beforeEach(() => {
  server = createMockServer();
  vi.stubGlobal("fetch", server.fetch);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("useEvents", () => {
  it("is loading first and then returns the events", async () => {
    server.seed(standup);
    const release = server.stallNext();

    const { result } = renderHook(() => useEvents(RANGE));
    expect(result.current.status).toBe("loading");
    expect(result.current.events).toEqual([]);

    release();
    await waitFor(() => expect(result.current.status).toBe("success"));
    expect(result.current.events.map((e) => e.title)).toEqual(["Standup"]);
  });

  it("reports the error when the fetch fails", async () => {
    server.failNext(500);

    const { result } = renderHook(() => useEvents(RANGE));

    await waitFor(() => expect(result.current.status).toBe("error"));
    expect(result.current.error?.status).toBe(500);
  });

  it("fetches again on reload and shows the new events", async () => {
    server.failNext(500);
    const { result } = renderHook(() => useEvents(RANGE));
    await waitFor(() => expect(result.current.status).toBe("error"));
    server.seed(standup);

    act(() => result.current.reload());
    expect(result.current.status).toBe("loading");

    await waitFor(() => expect(result.current.status).toBe("success"));
    expect(result.current.error).toBeUndefined();
    expect(result.current.events).toHaveLength(1);
  });

  it("keeps the loaded events when a later read fails", async () => {
    server.seed(standup);
    const { result } = renderHook(() => useEvents(RANGE));
    await waitFor(() => expect(result.current.hasLoaded).toBe(true));

    server.failNext("network");
    act(() => result.current.reload());

    await waitFor(() => expect(result.current.status).toBe("error"));
    expect(result.current.error?.isNetworkFailure).toBe(true);
    expect(result.current.events.map((e) => e.title)).toEqual(["Standup"]);
    expect(result.current.hasLoaded).toBe(true);
  });

  it("shows the last loaded events again when an offline move away returns to their range", async () => {
    server.seed(standup);
    const { result, rerender } = renderHook((range) => useEvents(range), { initialProps: RANGE });
    await waitFor(() => expect(result.current.hasLoaded).toBe(true));
    server.failNext("network");
    rerender({ from: "2031-01-01T00:00:00.000Z", to: "2031-12-31T23:59:59.000Z" });
    await waitFor(() => expect(result.current.status).toBe("error"));
    expect(result.current.events).toEqual([]);

    server.failNext("network");
    rerender(RANGE);

    await waitFor(() => expect(result.current.status).toBe("error"));
    expect(result.current.events.map((e) => e.title)).toEqual(["Standup"]);
  });

  it("fetches the new range when it changes", async () => {
    server.seed(standup);
    const { result, rerender } = renderHook((range) => useEvents(range), { initialProps: RANGE });
    await waitFor(() => expect(result.current.events).toHaveLength(1));

    rerender({ from: "2031-01-01T00:00:00.000Z", to: "2031-12-31T23:59:59.000Z" });

    await waitFor(() => expect(result.current.status).toBe("success"));
    expect(result.current.events).toEqual([]);
  });
});
