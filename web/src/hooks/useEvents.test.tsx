import { act, renderHook, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createMockServer, type MockServer } from "../api/mockServer";
import { useEvents, type UseEvents } from "./useEvents";

const RANGE = { from: "2030-01-01T00:00:00.000Z", to: "2030-12-31T23:59:59.000Z" };
const NEXT_RANGE = { from: "2031-01-01T00:00:00.000Z", to: "2031-12-31T23:59:59.000Z" };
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

  /** Renders the hook, reads RANGE and then NEXT_RANGE, and records what every later render returns. */
  async function renderAfterTwoReads() {
    server.seed(standup);
    const renders: UseEvents[] = [];
    const hook = renderHook(
      (range) => {
        const value = useEvents(range);
        renders.push(value);
        return value;
      },
      { initialProps: RANGE },
    );
    await waitFor(() => expect(hook.result.current.status).toBe("success"));
    hook.rerender(NEXT_RANGE);
    await waitFor(() => expect(hook.result.current.status).toBe("success"));
    renders.length = 0;
    return { ...hook, renders };
  }

  const titles = (value: UseEvents) => value.events.map((e) => e.title);

  it("shows a range read before at once and then the new answer", async () => {
    const { result, rerender, renders } = await renderAfterTwoReads();
    server.seed({ ...standup, title: "Retro" });
    const release = server.stallNext();

    rerender(RANGE);

    expect(renders.map(titles)).toEqual(renders.map(() => ["Standup"]));
    expect(renders[0]).toMatchObject({ status: "loading", hasLoaded: true });
    release();
    await waitFor(() => expect(result.current.status).toBe("success"));
    expect(titles(result.current)).toEqual(["Standup", "Retro"]);
  });

  it("returns no events in any render after a change to an unread range", async () => {
    server.seed(standup);
    const renders: UseEvents[] = [];
    const { result, rerender } = renderHook(
      (range) => {
        const value = useEvents(range);
        renders.push(value);
        return value;
      },
      { initialProps: RANGE },
    );
    await waitFor(() => expect(result.current.status).toBe("success"));
    renders.length = 0;
    server.stallNext();

    rerender(NEXT_RANGE);

    expect(renders.length).toBeGreaterThan(0);
    for (const value of renders) {
      expect(value).toMatchObject({ events: [], status: "loading", hasLoaded: false });
      expect(value.events).toBe(renders[0].events);
    }
  });

  it("keeps the cached events and reports the error when a background read answers 500", async () => {
    const { result, rerender } = await renderAfterTwoReads();
    server.failNext(500);

    rerender(RANGE);

    await waitFor(() => expect(result.current.status).toBe("error"));
    expect(result.current.error?.status).toBe(500);
    expect(titles(result.current)).toEqual(["Standup"]);
    expect(result.current.hasLoaded).toBe(true);
  });

  it("keeps the shown events during the refetch after invalidate", async () => {
    const { result, rerender } = await renderAfterTwoReads();
    rerender(RANGE);
    await waitFor(() => expect(result.current.status).toBe("success"));
    server.stallNext();

    act(() => result.current.invalidate());

    expect(result.current.status).toBe("loading");
    expect(result.current.hasLoaded).toBe(true);
    expect(titles(result.current)).toEqual(["Standup"]);
  });

  it("forgets the other ranges after invalidate", async () => {
    const { result, rerender } = await renderAfterTwoReads();
    act(() => result.current.invalidate());
    await waitFor(() => expect(result.current.status).toBe("success"));
    server.stallNext();

    rerender(RANGE);

    expect(result.current.events).toEqual([]);
    expect(result.current.hasLoaded).toBe(false);
  });

  it("leaves the other ranges cached on reload", async () => {
    const { result, rerender } = await renderAfterTwoReads();
    act(() => result.current.reload());
    await waitFor(() => expect(result.current.status).toBe("success"));
    server.stallNext();

    rerender(RANGE);

    expect(titles(result.current)).toEqual(["Standup"]);
    expect(result.current.hasLoaded).toBe(true);
  });

  it("does not remember a read that answers after invalidate and before the next read starts", async () => {
    server.seed(standup);
    const release = server.stallNext();
    const { result, rerender } = renderHook((range) => useEvents(range), { initialProps: RANGE });

    // Inside one act, React holds back the re-render, so the old read answers before the effect cleanup.
    await act(async () => {
      result.current.invalidate();
      server.stallNext();
      release();
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
    rerender(NEXT_RANGE);
    await waitFor(() => expect(result.current.status).toBe("success"));
    server.stallNext();
    rerender(RANGE);

    expect(result.current.events).toEqual([]);
    expect(result.current.hasLoaded).toBe(false);
  });

  it("stays ever loaded on a move to an unread range", async () => {
    const { result, rerender } = renderHook((range) => useEvents(range), { initialProps: RANGE });
    expect(result.current.hasEverLoaded).toBe(false);
    await waitFor(() => expect(result.current.hasEverLoaded).toBe(true));
    server.stallNext();

    rerender(NEXT_RANGE);

    expect(result.current.hasLoaded).toBe(false);
    expect(result.current.hasEverLoaded).toBe(true);
  });
});
