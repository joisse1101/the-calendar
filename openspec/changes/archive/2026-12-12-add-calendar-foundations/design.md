# Design

## Context

The repository is empty, so this change picks the whole base. See proposal.md for why. The stack of Node (TypeScript), a SQLite file, React with Vite and Vitest is already decided and is not reopened here. This design chooses the libraries inside that stack and fixes the layout, schema and API shape. The behavior itself is in the three specs.

## Goals / Non-Goals

**Goals:**
- Give changes B to E a stable API and schema to build on.
- Make every server rule testable on an in-memory database.
- Keep one language and one set of types across server and web.

**Non-Goals:**
- No screens, tokens or components, and no real front-end code beyond a Vite skeleton that builds.
- No sign-in, accounts or per-user permissions.
- No deployment setup, because hosting is not chosen.

## Decisions

### Libraries

- **Hono** (with `@hono/node-server`) for HTTP. It is small, typed, and its `app.request()` lets tests call the API without opening a port. Express was the alternative; it has no built-in typing and needs a real socket for easy testing.
- **better-sqlite3** for SQLite. It is synchronous, so a transaction is a plain function and the event write and log write are easy to keep atomic. `node:sqlite` was the alternative; it is still marked experimental in some Node versions, so the project avoids it. Assumed: better-sqlite3 installs a prebuilt binary on the Node version in use; the first install task checks this.
- **zod** for request validation, with schemas in `shared/` so the web side can reuse them. Hand-written checks were the alternative; they drift between server and web.
- **React and Vite** for the web side, **Vitest** for tests, and **tsx** to run the server in dev.
- All installs are local, through npm workspaces, with the lockfile committed.

### Repo layout

An npm workspaces monorepo with three packages: `server/` (Hono app, database code), `web/` (React and Vite) and `shared/` (types and zod schemas used by both). Workspaces keep one lockfile and let `web` and `server` import `shared` without relative paths.

Inside `server/`: `src/db.ts` (open database, apply schema), `src/events.ts` (event and log operations in one transaction), `src/app.ts` (routes and error mapping, built by a `createApp(db, options)` function), `src/rateLimit.ts`, `src/index.ts` (starts the listener). Because `createApp` takes the database as an argument, tests pass an in-memory one and never touch a file.

### npm scripts (root)

- `npm run dev` starts the server with tsx watch and the Vite dev server together.
- `npm run build` type-checks and builds `shared`, `server` and `web`.
- `npm test` runs Vitest once over all packages.
- `npm test -- server/src/events.test.ts -t "stale"` runs one file or one test name.

### Schema

```sql
CREATE TABLE events (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  title      TEXT NOT NULL CHECK (length(title) BETWEEN 1 AND 200),
  category   TEXT NOT NULL,
  start      TEXT NOT NULL,            -- ISO 8601 UTC
  end        TEXT NOT NULL CHECK (end >= start),
  all_day    INTEGER NOT NULL DEFAULT 0 CHECK (all_day IN (0, 1)),
  version    INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX events_start ON events (start);

CREATE TABLE change_log (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  event_id    INTEGER NOT NULL,        -- no foreign key: rows outlive the event
  editor      TEXT NOT NULL,
  action      TEXT NOT NULL CHECK (action IN ('added', 'edited', 'removed')),
  event_title TEXT NOT NULL,
  at          TEXT NOT NULL
);
CREATE INDEX change_log_at ON change_log (id DESC);
```

Times are stored as ISO text so they sort correctly and survive time zones. The category is a free text field here; change C decides the fixed list. The change log has no foreign key because a delete removes the event but must keep its history. The schema is applied by a `schema_version` pragma check, so later changes add steps instead of editing this one.

### Stale versions (no last-write-wins)

An edit runs `UPDATE events SET ..., version = version + 1 WHERE id = ? AND version = ?` inside the transaction. When zero rows change, the code reads the event: absent means 404, present means 409 with the current event in the body. Two writers cannot both win because the check and the write are one statement.

### Rate limit

A fixed window of 120 requests per 60 seconds per client IP, kept in a memory map and cleaned when windows end. It is a Hono middleware on `/api/*`, with the clock and limits passed in so tests control time. The IP is the socket address; `X-Forwarded-For` is ignored unless an option names a trusted proxy, because a client could otherwise fake it. A sliding window was the alternative; it costs more code for no gain at this size. The limit resets on restart, which is acceptable here.

### API contract

All paths are under `/api`, bodies are JSON, and field names are camelCase (`allDay`, `eventId`, `eventTitle`). The full endpoint table, the field list and the error codes are written in the specs and copied into `wiki/calendar-server/reference.md`. Errors use `{ "error": { "code", "message" } }`; the codes are `bad_request`, `not_found`, `version_conflict`, `rate_limited` and `internal`.

### Editing as

The editor name arrives in the body as `editor`, is trimmed, limited to 60 characters and defaults to "Someone". It goes only into `change_log.editor`. No code path reads it for a decision.

### Tests

Vitest with `new Database(":memory:")` per test. Tests cover the schema, version rules, transaction atomicity (a forced log failure rolls the event back), each endpoint including 400, 404, 409 and 429, and rate-limit timing with a fake clock. No test opens a database file.

## Risks / Trade-offs

- [better-sqlite3 needs a native binary] → Check the install in the first task, and fall back to `node:sqlite` behind the same `db.ts` wrapper if it fails.
- [An in-memory rate limit is lost on restart and not shared between processes] → Run one process; revisit if hosting changes.
- [Behind a proxy every client may look like one IP] → The trusted-proxy option exists, and the wiki reference documents it.
- [Open write access allows vandalism] → The rate limit and the change log limit the harm. Restoring deleted events is out of scope.
- [Free-text category may collect odd values] → Change C fixes the list.
