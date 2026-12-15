import type { Db } from "./db.js";

/** A timed event of this length before the upgrade has an end the app derived. */
const DERIVED_LENGTH_MS = 3_600_000;

interface OldEventRow {
  id: number;
  title: string;
  start: string;
  end: string;
  all_day: number;
  version: number;
  created_at: string;
  updated_at: string;
}

interface BrokenReference {
  table: string;
  rowid: number;
}

function keptEnd({ start, end, all_day }: OldEventRow): string | null {
  const isDerived = all_day === 0 && Date.parse(end) - Date.parse(start) === DERIVED_LENGTH_MS;
  return isDerived ? null : end;
}

function copyEvents(db: Db): void {
  const rows = db.prepare("SELECT * FROM events ORDER BY id").all() as OldEventRow[];
  const insert = db.prepare(
    `INSERT INTO events_new (id, title, start, end, all_day, version, created_at, updated_at)
     VALUES (@id, @title, @start, @end, @all_day, @version, @created_at, @updated_at)`,
  );
  for (const row of rows) {
    insert.run({ ...row, end: keptEnd(row) });
  }
}

/** The highest id `events` has handed out, deleted events included. */
function readLastId(db: Db): number {
  const handedOut = db.prepare("SELECT seq FROM sqlite_sequence WHERE name = 'events'").pluck().get();
  const stored = db.prepare("SELECT coalesce(max(id), 0) FROM events").pluck().get();
  return Math.max((handedOut as number | undefined) ?? 0, stored as number);
}

function writeLastId(db: Db, lastId: number): void {
  const update = db.prepare("UPDATE sqlite_sequence SET seq = ? WHERE name = 'events'").run(lastId);
  // There is no row when the new table received no event.
  if (update.changes === 0) {
    db.prepare("INSERT INTO sqlite_sequence (name, seq) VALUES ('events', ?)").run(lastId);
  }
}

function checkReferences(db: Db): void {
  const broken = db.pragma("foreign_key_check") as BrokenReference[];
  if (broken.length === 0) return;
  const lines = broken.map((row) => `  ${row.table} ${row.rowid}: points at no row`);
  throw new Error(["The database cannot be upgraded until these rows are fixed:", ...lines].join("\n"));
}

/**
 * The schema step that makes an event's end optional, adds its time zone and removes the end of
 * each timed event that lasts exactly one hour. It must run inside a transaction, as `applySchema`
 * does, so that a throw leaves the database as it was. Throws when a reference points at no row.
 */
export function upgradeToOptionalEnds(db: Db): void {
  // Read before the drop, which forgets the ids of deleted events.
  const lastId = readLastId(db);
  // SQLite cannot change a column in place, so the table is rebuilt.
  db.exec(`
    CREATE TABLE events_new (
      id         INTEGER PRIMARY KEY AUTOINCREMENT,
      title      TEXT NOT NULL CHECK (length(title) BETWEEN 1 AND 200),
      start      TEXT NOT NULL,
      end        TEXT CHECK (end IS NULL OR end >= start),
      all_day    INTEGER NOT NULL DEFAULT 0 CHECK (all_day IN (0, 1)),
      version    INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      time_zone  TEXT
    );
  `);
  copyEvents(db);
  db.exec(`
    DROP TABLE events;
    ALTER TABLE events_new RENAME TO events;
    CREATE INDEX events_start ON events (start);
  `);
  writeLastId(db, lastId);
  checkReferences(db);
}
