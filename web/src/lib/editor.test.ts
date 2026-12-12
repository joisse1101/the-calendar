import { DEFAULT_EDITOR, EDITOR_MAX_LENGTH } from "@calendar/shared";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createEvent, deleteEvent, updateEvent } from "../api/client";
import { createMockServer, type MockServer } from "../api/mockServer";
import * as editor from "./editor";

const fields = {
  title: "Picnic",
  category: "personal",
  start: "2030-06-01T12:00:00.000Z",
  end: "2030-06-01T14:00:00.000Z",
  allDay: false,
};

let server: MockServer;

beforeEach(() => {
  window.localStorage.clear();
  editor.resetEditorNameMemory();
  server = createMockServer();
  vi.stubGlobal("fetch", server.fetch);
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("editor name store", () => {
  it("returns the fallback name when none was chosen", () => {
    expect(editor.getEditorName()).toBe(DEFAULT_EDITOR);
  });

  it("keeps the trimmed name after a reload", async () => {
    expect(editor.setEditorName("  alice  ")).toBe(true);

    vi.resetModules();
    const reloaded = await import("./editor");

    expect(reloaded.getEditorName()).toBe("alice");
    expect(window.localStorage.getItem(editor.EDITOR_NAME_KEY)).toBe("alice");
  });

  it("falls back to memory when localStorage is blocked", () => {
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new Error("blocked");
    });
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("blocked");
    });

    expect(editor.setEditorName("bob")).toBe(true);

    expect(editor.getEditorName()).toBe("bob");
  });

  it("rejects an empty name and keeps the old one", () => {
    editor.setEditorName("alice");

    expect(editor.setEditorName("   ")).toBe(false);
    expect(editor.getEditorName()).toBe("alice");
  });

  it("rejects a name over the limit and accepts one at the limit", () => {
    expect(editor.setEditorName("a".repeat(EDITOR_MAX_LENGTH + 1))).toBe(false);
    expect(editor.getEditorName()).toBe(DEFAULT_EDITOR);

    expect(editor.setEditorName("a".repeat(EDITOR_MAX_LENGTH))).toBe(true);
    expect(editor.getEditorName()).toHaveLength(EDITOR_MAX_LENGTH);
  });

  it("tells subscribers after a name is set, and not after unsubscribing", () => {
    const listener = vi.fn();
    const unsubscribe = editor.subscribeEditorName(listener);

    editor.setEditorName("alice");
    unsubscribe();
    editor.setEditorName("bob");

    expect(listener).toHaveBeenCalledTimes(1);
  });
});

describe("editor name on writes", () => {
  it("sends the chosen name as the editor on create, update and delete", async () => {
    editor.setEditorName("alice");

    const created = await createEvent(fields);
    const updated = await updateEvent(created.id, { ...fields, version: created.version });
    await deleteEvent(created.id, updated.version);

    expect(server.writes().map((write) => write.editor)).toEqual(["alice", "alice", "alice"]);
  });

  it("sends the request body editor field on a stubbed fetch for all three writes", async () => {
    editor.setEditorName("alice");
    const fetchStub = vi.fn(server.fetch);
    vi.stubGlobal("fetch", fetchStub);

    const created = await createEvent(fields);
    const updated = await updateEvent(created.id, { ...fields, version: created.version });
    await deleteEvent(created.id, updated.version);

    const bodies = fetchStub.mock.calls.map(([, init]) => JSON.parse(String(init?.body)));
    expect(bodies.map((body) => body.editor)).toEqual(["alice", "alice", "alice"]);
    expect(fetchStub.mock.calls.map(([, init]) => init?.method)).toEqual(["POST", "PUT", "DELETE"]);
  });

  it("sends the fallback name on all three writes when none was chosen", async () => {
    const created = await createEvent(fields);
    const updated = await updateEvent(created.id, { ...fields, version: created.version });
    await deleteEvent(created.id, updated.version);

    expect(server.writes().map((write) => write.editor)).toEqual([DEFAULT_EDITOR, DEFAULT_EDITOR, DEFAULT_EDITOR]);
  });
});
