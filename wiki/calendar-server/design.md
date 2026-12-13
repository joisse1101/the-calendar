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
- `devices.ts` holds device tokens, security codes, device state and the checks of who may do what.
- `names.ts` holds the admin changes, the admin overview and the count of wrong codes.
- `app.ts` holds the routes and the mapping from errors to responses, built by `createApp(db, options)`.
- `rateLimit.ts` holds the rate-limit middleware.
- `index.ts` reads the environment and starts the listener; nothing runs when it is only imported.
- `testing/` holds the test helper that registers a device, and is left out of the build.

Because `createApp` takes the database as an argument, a test passes an in-memory database and never touches a file. `events.ts`, `devices.ts` and `names.ts` take the database and a clock and import nothing from Hono.

### Serving the page

`createApp` takes an optional `webDir`, and `index.ts` passes it `WEB_DIR`. The Hono Node adapter's `serveStatic` delivers the files, mounted after the API routes and only for reads outside `/api`. A read that names no file gets `index.html`, because the browser handles routes such as `/changes` and a reload must reach the page. Under `/assets` a missing file stays 404, so a broken build shows as a missing file instead of HTML in place of a script.

Without `WEB_DIR` nothing changes, so development keeps using the Vite dev server. `index.ts` refuses to start when the folder has no `index.html`, so a wrong setting shows at start instead of as a 404 later. Serving the files from nginx was passed over because the page and the API would then be two things to version together.

### Schema

Five tables hold everything. `events` has the fields in the [reference](reference.md#event-fields) with columns named in snake case, such as `all_day`, and an index on `start`. `change_log` has `event_id`, `editor`, `action`, `event_title` and `at`, with an index on its id in descending order.

The other three came with the second schema step, which only adds tables, so stored events and log rows stay as they were.

| Table | Columns |
| --- | --- |
| `names` | `id`, `name` (unique, ignoring case), `is_admin`, `is_disabled`, `created_at` |
| `devices` | `id`, `token_hash` (unique), `name_id`, `label`, `code` (unique), `code_expires_at`, `last_seen_at`, `created_at` |
| `admin_log` | `id`, `actor`, `action`, `target`, `at` |

A `devices` row is either waiting, with a code and no name, or registered, with a name and a label and no code, and a table check enforces this. One table for both was chosen over a separate table of codes, because registering would then have to copy the token hash between tables, which makes SQL written by hand error-prone. The `created_at` columns default to the same text form as the times the server writes, so SQL written by hand supplies no times. The unique rule on `names` ignores case only for ASCII letters, so the server also compares lower-cased names before an insert. `admin_log.actor` and `target` are text, because an entry must outlive what it names.

The schema is a list of steps, and the database's `user_version` setting records how many have run. A later change adds a step instead of editing an old one. Times are stored as ISO text so they sort correctly across time zones. The database refuses an empty or over-long title, an end before the start and an unknown action. `change_log.event_id` has no foreign key because a delete removes the event but must keep its history.

### Stale-version rule

An edit runs `UPDATE events SET ..., version = version + 1 WHERE id = ? AND version = ?` inside a transaction. When no row changes, the code reads the event: absent means 404 and present means 409 with the current event in the body. Delete works the same way with `DELETE ... WHERE id = ? AND version = ?`. Because the check and the write are one statement, two writers cannot both win, and the later one is told to reload rather than overwriting the first.

### Rate limit

The limit is a fixed window of 120 requests per 60 seconds per client address, kept in a memory map that drops windows when they end. It is a Hono middleware on `/api/*`, and the clock, the limits and the address lookup can be passed in so tests control time. The address is the socket address, and `X-Forwarded-For` is ignored unless `TRUSTED_PROXY` is `true`, because a client could otherwise fake its address. A sliding window was passed over because it costs more code for no gain at this size. The limit resets on restart and is not shared between processes, which is acceptable while one process runs.

### Device check

A server-set cookie holds 32 random bytes, and the database stores only their SHA-256 hash. The cookie is `HttpOnly` so page scripts cannot read it, which a token kept in the browser's own storage would not give. It has no `Secure` flag because the Pi serves plain http, so it travels unencrypted on the home network. The server replaces any token it does not recognise, so a client never chooses its own.

One middleware on `/api/*` turns the cookie into a device and name, and refuses the request otherwise. It covers every route, so a new route is refused by default, and only the session request is exempt. A second middleware on `/api/admin/*` requires the admin right. A refused request creates no row and sets no cookie, and its only write is the last-seen time of a known device.

A write must declare a JSON body, because a form on another site cannot, which blocks a forged form post.

### Admin changes

Each admin change and its log row share one transaction, which first reads the acting device again. Two admins who disable each other therefore cannot both succeed. An admin cannot disable their own name or remove their own admin right, so there is always an admin left by name.

Wrong codes are counted per admin device in memory, like the rate limit. A stored count and a reset button were passed over as more than a home calendar needs.

### Editor name

The editor name is the name of the device that sends the change, taken from the device check, and an `editor` field in a request is ignored. The log stores it as text, so it stays when the name is disabled or the device removed.

## Checked and unchecked

Checked against the code in `server/src/` and `shared/src/`. Assumed: better-sqlite3 installs a prebuilt binary on the Node version in use, because the install worked here but other machines were not tried.
