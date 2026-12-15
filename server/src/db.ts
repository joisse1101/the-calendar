import { COLOUR_IDS } from "@calendar/shared";
import Database from "better-sqlite3";
import { upgradeToIds } from "./upgradeToIds.js";
import { upgradeToOptionalEnds } from "./upgradeToOptionalEnds.js";

export type Db = Database.Database;

/** SQL text, or a function for a change that SQL alone would make hard to read or test. */
export type SchemaStep = string | ((db: Db) => void);

/**
 * Colours live in two tables: `colours` (the twelve ids, so colour_id 1 to 12 follow the default
 * order) and `names_to_colours`, which only pairs a name with a colour. A name appears once and a
 * colour appears once. Existing names get the colours in id order; a name past the twelfth gets
 * none, because a unique colour cannot be shared, so it has no pairing.
 */
function addNameColours(db: Db): void {
  db.exec(`
    CREATE TABLE colours (
      colour_id INTEGER PRIMARY KEY,
      colour    TEXT NOT NULL UNIQUE
    );
    CREATE TABLE names_to_colours (
      name_id   INTEGER PRIMARY KEY REFERENCES names (id),
      colour_id INTEGER NOT NULL UNIQUE REFERENCES colours (colour_id)
    );
  `);
  const addColour = db.prepare("INSERT INTO colours (colour_id, colour) VALUES (?, ?)");
  COLOUR_IDS.forEach((id, position) => addColour.run(position + 1, id));
  const ids = db.prepare("SELECT id FROM names ORDER BY id LIMIT ?").pluck().all(COLOUR_IDS.length) as number[];
  const pair = db.prepare("INSERT INTO names_to_colours (name_id, colour_id) VALUES (?, ?)");
  ids.forEach((id, position) => pair.run(id, position + 1));
}

/** Each entry upgrades the schema by one step; later changes append steps. */
export const MIGRATIONS: readonly SchemaStep[] = [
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
  // The created_at defaults match toISOString(), so SQL written by hand needs no times.
  `
  CREATE TABLE names (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    name        TEXT NOT NULL UNIQUE COLLATE NOCASE CHECK (length(name) BETWEEN 1 AND 60),
    is_admin    INTEGER NOT NULL DEFAULT 0 CHECK (is_admin IN (0, 1)),
    is_disabled INTEGER NOT NULL DEFAULT 0 CHECK (is_disabled IN (0, 1)),
    created_at  TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
  );

  CREATE TABLE devices (
    id              INTEGER PRIMARY KEY AUTOINCREMENT,
    token_hash      TEXT NOT NULL UNIQUE,
    name_id         INTEGER REFERENCES names (id),
    label           TEXT CHECK (length(label) BETWEEN 1 AND 60),
    code            TEXT UNIQUE,
    code_expires_at TEXT,
    last_seen_at    TEXT,
    created_at      TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
    CHECK (
      (name_id IS NULL AND label IS NULL AND code IS NOT NULL AND code_expires_at IS NOT NULL)
      OR (name_id IS NOT NULL AND label IS NOT NULL AND code IS NULL AND code_expires_at IS NULL)
    )
  );

  CREATE TABLE admin_log (
    id     INTEGER PRIMARY KEY AUTOINCREMENT,
    actor  TEXT NOT NULL,
    action TEXT NOT NULL CHECK (action IN (
      'name_added', 'name_disabled', 'name_enabled', 'admin_given', 'admin_removed',
      'device_registered', 'device_removed'
    )),
    target TEXT NOT NULL,
    at     TEXT NOT NULL
  );
  `,
  upgradeToIds,
  "ALTER TABLE events DROP COLUMN category",
  // Who each event is for; no rows means Everyone. No foreign key to events, so that a later step
  // can rebuild that table without touching these rows.
  `
  CREATE TABLE event_people (
    event_id INTEGER NOT NULL,
    name_id  INTEGER NOT NULL REFERENCES names (id),
    PRIMARY KEY (event_id, name_id)
  );
  `,
  upgradeToOptionalEnds,
  // Repeats. A series is one events row with a rule; event_exceptions holds the dates taken out of
  // it, without a foreign key for the same reason as event_people.
  `
  ALTER TABLE events ADD COLUMN repeat_rule TEXT;
  ALTER TABLE events ADD COLUMN updated_by INTEGER REFERENCES names (id);
  ALTER TABLE events ADD COLUMN local_start INTEGER;
  ALTER TABLE events ADD COLUMN local_end INTEGER;
  UPDATE events SET updated_by =
    (SELECT editor_id FROM change_log WHERE event_id = events.id ORDER BY id DESC LIMIT 1);

  CREATE TABLE event_exceptions (
    event_id INTEGER NOT NULL,
    date     TEXT NOT NULL,
    PRIMARY KEY (event_id, date)
  );

  ALTER TABLE change_log ADD COLUMN scope TEXT CHECK (scope IN ('one', 'following', 'all'));
  ALTER TABLE change_log ADD COLUMN occurrence_date TEXT;
  `,
  addNameColours,
  // A rename keeps the old and the new name as text, because the id of the renamed name can only
  // show its newest name. The CHECK list cannot be altered, so the table is rebuilt.
  `
  CREATE TABLE admin_log_new (
    id               INTEGER PRIMARY KEY AUTOINCREMENT,
    actor_id         INTEGER NOT NULL REFERENCES names (id),
    action           TEXT NOT NULL CHECK (action IN (
      'name_added', 'name_disabled', 'name_enabled', 'admin_given', 'admin_removed',
      'device_registered', 'device_removed', 'name_renamed'
    )),
    target_name_id   INTEGER REFERENCES names (id),
    target_device_id INTEGER REFERENCES devices (id),
    at               TEXT NOT NULL,
    old_name         TEXT,
    new_name         TEXT,
    CHECK (
      (action IN ('device_registered', 'device_removed')
        AND target_device_id IS NOT NULL AND target_name_id IS NULL)
      OR (action NOT IN ('device_registered', 'device_removed')
        AND target_name_id IS NOT NULL AND target_device_id IS NULL)
    ),
    CHECK ((action = 'name_renamed') = (old_name IS NOT NULL AND new_name IS NOT NULL))
  );
  INSERT INTO admin_log_new (id, actor_id, action, target_name_id, target_device_id, at)
    SELECT id, actor_id, action, target_name_id, target_device_id, at FROM admin_log;
  DROP TABLE admin_log;
  ALTER TABLE admin_log_new RENAME TO admin_log;
  `,
];

export function getSchemaVersion(db: Db): number {
  return db.pragma("user_version", { simple: true }) as number;
}

/**
 * Applies the schema steps the database has not seen yet, tracked by `user_version`. Each step
 * runs in one transaction with its version number, so a step that throws changes nothing.
 */
export function applySchema(db: Db, steps: readonly SchemaStep[] = MIGRATIONS): void {
  const current = getSchemaVersion(db);
  for (let index = current; index < steps.length; index += 1) {
    const step = steps[index];
    db.transaction(() => {
      if (typeof step === "string") {
        db.exec(step);
      } else {
        step(db);
      }
      db.pragma(`user_version = ${index + 1}`);
    })();
  }
}

/** Opens a database (use ":memory:" in tests) and brings its schema up to date. */
export function openDatabase(path: string): Db {
  const db = new Database(path);
  applySchema(db);
  return db;
}
