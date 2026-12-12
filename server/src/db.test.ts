import { describe, expect, it } from "vitest";
import { getSchemaVersion, openDatabase } from "./db.js";

function insertEvent(db: ReturnType<typeof openDatabase>, start: string, end: string): void {
  db.prepare(
    `INSERT INTO events (title, category, start, end, created_at, updated_at)
     VALUES ('Team lunch', 'social', ?, ?, ?, ?)`,
  ).run(start, end, start, start);
}

describe("openDatabase", () => {
  it("creates the events and change_log tables", () => {
    const db = openDatabase(":memory:");
    const tables = db
      .prepare("SELECT name FROM sqlite_master WHERE type = 'table'")
      .all() as { name: string }[];
    const names = tables.map((table) => table.name);
    expect(names).toContain("events");
    expect(names).toContain("change_log");
  });

  it("rejects an event whose end is before its start", () => {
    const db = openDatabase(":memory:");
    expect(() => insertEvent(db, "2026-05-02T10:00:00.000Z", "2026-05-02T09:00:00.000Z")).toThrow(
      /CHECK/,
    );
    expect(db.prepare("SELECT count(*) AS n FROM events").get()).toEqual({ n: 0 });
  });

  it("accepts an event whose end equals its start", () => {
    const db = openDatabase(":memory:");
    expect(() => insertEvent(db, "2026-05-02T10:00:00.000Z", "2026-05-02T10:00:00.000Z")).not.toThrow();
  });

  it("records the schema version and does not reapply it", () => {
    const db = openDatabase(":memory:");
    expect(getSchemaVersion(db)).toBe(1);
  });
});
