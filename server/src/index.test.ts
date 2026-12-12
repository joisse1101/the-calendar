import { existsSync } from "node:fs";
import { Server } from "node:net";
import { describe, expect, it, vi } from "vitest";

describe("index module", () => {
  it("opens no database file and starts no listener when imported", async () => {
    const listen = vi.spyOn(Server.prototype, "listen");
    const fileExistedBefore = existsSync("data/calendar.db");

    const index = await import("./index.js");

    expect(listen).not.toHaveBeenCalled();
    expect(existsSync("data/calendar.db")).toBe(fileExistedBefore);
    expect(typeof index.start).toBe("function");
    expect(index.DEFAULT_PORT).toBe(3000);
    expect(index.DEFAULT_DATABASE_FILE).toBe("data/calendar.db");
    listen.mockRestore();
  });
});
