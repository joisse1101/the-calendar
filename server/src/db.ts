import Database from "better-sqlite3";

export type Db = Database.Database;

/** Each entry upgrades the schema by one step; later changes append steps. */
const MIGRATIONS: readonly string[] = [
  `
  CREATE TABLE events (
    id         INTEGER PRIMARY KEY AUTOINCREMENT,
    title      TEXT NOT NULL CHECK (length(title) BETWEEN 1 AND 200),
    category   TEXT NOT NULL,
    start      TEXT NOT NULL,
    end        TEXT NOT NULL CHECK (end >= start),
    all_day    INTEGER NOT NULL DEFAULT 0 CHECK (all_day IN (0, 1)),
    version    INTEGER NOT NULL DEFAULT 1,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );
  CREATE INDEX events_start ON events (start);

  CREATE TABLE change_log (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    event_id    INTEGER NOT NULL,
    editor      TEXT NOT NULL,
    action      TEXT NOT NULL CHECK (action IN ('added', 'edited', 'removed')),
    event_title TEXT NOT NULL,
    at          TEXT NOT NULL
  );
  CREATE INDEX change_log_at ON change_log (id DESC);
  `,
];

export function getSchemaVersion(db: Db): number {
  return db.pragma("user_version", { simple: true }) as number;
}

/** Applies the schema steps the database has not seen yet, tracked by `user_version`. */
export function applySchema(db: Db): void {
  const current = getSchemaVersion(db);
  for (let step = current; step < MIGRATIONS.length; step += 1) {
    db.transaction(() => {
      db.exec(MIGRATIONS[step]);
      db.pragma(`user_version = ${step + 1}`);
    })();
  }
}

/** Opens a database (use ":memory:" in tests) and brings its schema up to date. */
export function openDatabase(path: string): Db {
  const db = new Database(path);
  applySchema(db);
  return db;
}
