import { DEFAULT_EDITOR } from "@calendar/shared";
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
  server = createMockServer();
  vi.stubGlobal("fetch", server.fetch);
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("getEditorName", () => {
  it("returns the default editor name", () => {
    expect(editor.getEditorName()).toBe(DEFAULT_EDITOR);
  });

  it("is sent as the editor on create, update and delete", async () => {
    vi.spyOn(editor, "getEditorName").mockReturnValue("alice");

    const created = await createEvent(fields);
    const updated = await updateEvent(created.id, { ...fields, version: created.version });
    await deleteEvent(created.id, updated.version);

    expect(server.writes().map((write) => write.editor)).toEqual(["alice", "alice", "alice"]);
  });

  it("sends the default editor when nothing replaces it", async () => {
    await createEvent(fields);

    expect(server.writes()[0].editor).toBe(DEFAULT_EDITOR);
  });
});
