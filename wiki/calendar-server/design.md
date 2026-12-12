# Calendar server design

## Current design

This section says how the calendar server works and why. For the facts to look up, see the [reference](reference.md). For how to run it, see the [overview](overview.md).

### Libraries

- **Hono** with its Node adapter serves HTTP. It is small and typed, and its `app.request()` lets tests call the API without opening a port.
- **better-sqlite3** reads and writes SQLite. It is synchronous, so a transaction is a plain function and an event write and its log write are easy to keep atomic. The built-in `node:sqlite` was passed over because some Node versions still mark it experimental.
- **zod** validates requests. The schemas live in `shared/` so the web side can reuse them instead of keeping hand-written checks that drift apart.
- **React and Vite** build the web side, **Vitest** runs the tests and **tsx** runs the server in development.

### Layout

The repo is an npm workspaces monorepo with three packages. `shared/` holds the types and zod schemas that both sides import, `server/` holds the Hono app and the database code, and `web/` holds the React app. Workspaces keep one lockfile and let `web` and `server` import `shared` without relative paths.

Inside `server/src/`:

- `db.ts` opens the database and applies the schema.
- `events.ts` holds the event and change-log operations, each in one transaction.
- `app.ts` holds the routes and the mapping from errors to responses, built by `createApp(db, options)`.
- `rateLimit.ts` holds the rate-limit middleware.
- `index.ts` reads the environment and starts the listener; nothing runs when it is only imported.

Because `createApp` takes the database as an argument, a test passes an in-memory database and never touches a file.

### Serving the page

`createApp` takes an optional `webDir`, and `index.ts` passes it `WEB_DIR`. The Hono Node adapter's `serveStatic` delivers the files, mounted after the API routes and only for reads outside `/api`. A read that names no file gets `index.html`, because the browser handles routes such as `/changes` and a reload must reach the page. Under `/assets` a missing file stays 404, so a broken build shows as a missing file instead of HTML in place of a script.

Without `WEB_DIR` nothing changes, so development keeps using the Vite dev server. `index.ts` refuses to start when the folder has no `index.html`, so a wrong setting shows at start instead of as a 404 later. Serving the files from nginx was passed over because the page and the API would then be two things to version together.

### Schema

Two tables hold everything. `events` has the fields in the [reference](reference.md#event-fields) with columns named in snake case, such as `all_day`, and an index on `start`. `change_log` has `event_id`, `editor`, `action`, `event_title` and `at`, with an index on its id in descending order.

The schema is a list of steps, and the database's `user_version` setting records how many have run. A later change adds a step instead of editing an old one. Times are stored as ISO text so they sort correctly across time zones. The database refuses an empty or over-long title, an end before the start and an unknown action. `change_log.event_id` has no foreign key because a delete removes the event but must keep its history.

### Stale-version rule

An edit runs `UPDATE events SET ..., version = version + 1 WHERE id = ? AND version = ?` inside a transaction. When no row changes, the code reads the event: absent means 404 and present means 409 with the current event in the body. Delete works the same way with `DELETE ... WHERE id = ? AND version = ?`. Because the check and the write are one statement, two writers cannot both win, and the later one is told to reload rather than overwriting the first.

### Rate limit

The limit is a fixed window of 120 requests per 60 seconds per client address, kept in a memory map that drops windows when they end. It is a Hono middleware on `/api/*`, and the clock, the limits and the address lookup can be passed in so tests control time. The address is the socket address, and `X-Forwarded-For` is ignored unless `TRUSTED_PROXY` is `true`, because a client could otherwise fake its address. A sliding window was passed over because it costs more code for no gain at this size. The limit resets on restart and is not shared between processes, which is acceptable while one process runs.

### Editor name

The editor name arrives in the request body, is trimmed and limited to 60 characters, and defaults to `Someone`. It goes only into the change log. No code reads it to make a decision, because the calendar has no sign-in and the name cannot be trusted.

## Checked and unchecked

Checked against the code in `server/src/` and `shared/src/`. Assumed: better-sqlite3 installs a prebuilt binary on the Node version in use, because the install worked here but other machines were not tried.
