# Design

## Context

See proposal.md for why. The relevant current state:

- `createApp(db, options)` in `server/src/app.ts` mounts the rate limiter on `/api/*` and then the routes. Nothing identifies the caller.
- `server/src/db.ts` holds the schema as a list of steps tracked by `user_version`. There is one step.
- Event request schemas in `shared/src/index.ts` carry `editor`, filled by `web/src/api/client.ts` from a name in localStorage.
- The web page has no network layer for identity, two routes and three layouts chosen by `useViewport`.
- On the Pi the page is served over plain `http` under two host names. The image has no `sqlite3` tool.
- The design files are in `.scratch/issue-design/` (git-ignored, from the zip attached to issue 4). They are the source of truth for layout, wording, states and interactions.

## Goals / Non-Goals

**Goals:**

- One server-side check that every `/api` request passes, so a new route is refused by default.
- A schema simple enough to add the first admin with two SQL statements and no secret handling.

**Non-Goals:**

Protecting against someone who can read the home network's traffic or the database file, and keeping an admin session apart from the device identity: the device is the admin.

## Decisions

### A server-set cookie holds the identity

The cookie `calendar_device` holds 32 random bytes. It is `HttpOnly`, `SameSite=Strict`, `Path=/` and lasts 400 days (the longest browsers keep), renewed on every state request. It has no `Secure` flag because the Pi serves plain `http`. The database stores its SHA-256 hash.

A token in localStorage sent as a header was rejected: page scripts could read it, and some browsers discard script-written storage after a week without a visit.

The server issues a new token whenever it does not recognise the one sent, so a client never chooses its own.

### One devices table holds waiting and registered devices

Migration step 2 adds three tables:

| Table | Columns |
| --- | --- |
| `names` | `id`, `name` (unique, ignoring case), `is_admin`, `is_disabled`, `created_at` |
| `devices` | `id`, `token_hash` (unique), `name_id`, `label`, `code` (unique), `code_expires_at`, `last_seen_at`, `created_at` |
| `admin_log` | `id`, `actor`, `action`, `target`, `at` |

A waiting device has `name_id` empty and a code; a registered one has a name and label and no code, and a table check enforces this. `created_at` columns get a database default in the same text form as `toISOString()`, so hand-written SQL does not supply times. `admin_log.actor` and `target` are text, like `change_log.editor`, because entries must outlive what they name.

A separate codes table, as the issue sketches, was rejected: registering would have to copy the token hash across tables, which is what makes hand-written SQL error-prone. Names are never deleted, so no delete rule is needed. The case rule uses SQLite's `NOCASE`, which folds ASCII only; the server also compares lower-cased names before an insert.

### The first admin is added with documented SQL

The wiki page gives one script for `sudo sqlite3` against the database file while the calendar runs: add the name or give it the admin right and enable it, then attach the waiting device whose unexpired code is given, and print the number of rows changed. The same script covers the first admin, promoting a name and recovering from a lockout. It is safe to run again. The database uses the default rollback journal, so a second writer only waits for the lock (`.timeout`).

The issue's server command was rejected by the project owner in favour of this. A test runs the SQL from the wiki page against a migrated in-memory database, so the page cannot drift from the schema.

### The device check is a middleware that refuses by default

After the rate limiter, one middleware on `/api/*` resolves the cookie to a device and name, refuses with 401 or 403, and puts the device on the request context. Only `POST /api/device/session` is exempt. A second middleware on `/api/admin/*` requires the admin right. Routes read the editor name from the context. Writes must send `Content-Type: application/json`, which blocks a cross-site form post.

Domain code goes in `server/src/devices.ts` and `server/src/names.ts`, which take the database and a clock and import nothing from Hono, like `events.ts`. Each admin change and its log row share one transaction, which also re-reads the actor, so two admins disabling each other cannot both succeed.

### Wrong codes are counted in memory

The count of wrong codes is kept per admin device in memory, in a 10 minute window that starts at the first wrong code, like the request rate limit. A restart of the calendar clears it, which is the only early reset. A reset button and a stored count were rejected as more than a home calendar needs. The page works out the minutes to show from `Retry-After`, rounded up.

### API

| Method and path | Body | Success | Errors |
| --- | --- | --- | --- |
| `POST /api/device/session` | none | `{status:"pending", code, expiresAt}`, `{status:"blocked"}` or `{status:"registered", name, isAdmin, names}` | 429 |
| `GET /api/admin/overview` | | names with their devices, and the newest 50 log entries | |
| `POST /api/admin/names` | `name`, `isAdmin` | 201 | 400, 409 `name_taken` |
| `PATCH /api/admin/names/:id` | `isAdmin` or `isDisabled` | 200 | 404, 403 `own_name` |
| `POST /api/admin/devices` | `code`, `label`, `nameId` | 201 | 400 `code_invalid`, 429 |
| `DELETE /api/admin/devices/:id` | none | 204 | 404 |

`names` lists all names in the order added, so the page can colour badges; only registered devices get it. A badge for a name not in the list (an old log entry) keeps today's colour-from-the-text rule, and the fixed list of four people is removed.

The new error codes are `device_unregistered` (401), `device_blocked`, `admin_required`, `own_name` (403), `name_taken` (409), `code_invalid` (400) and `code_attempts` (429, the wrong-code limit, so the page can tell it from `rate_limited`).

Registering to a missing or disabled name is 400 `bad_request` and does not count as a wrong code. `PATCH` takes exactly one of `isAdmin` and `isDisabled`. Codes are stored in capitals without the hyphen.

The JSON content type check covers `POST`, `PUT`, `PATCH` and `DELETE`, including requests with an empty body. Only the session route creates a device row or sets the cookie.

### The web page gates on a session provider

A `SessionProvider` above the app asks for the device state on load and shows the code screen, the blocked screen or the app. While pending or blocked it asks again every 5 seconds, 12 requests a minute against a limit of 120. The API client reports any 401 `device_unregistered` or 403 `device_blocked` to the provider, which asks for the state again. That is how an open calendar notices a disabled or removed device on its next request, with no polling while registered. A 403 `admin_required` also refreshes the state, so a lost admin right removes the page and link.

`last_seen_at` is written at most once a minute per device.

### Admin page reuses the layout pieces

A new `/admin` route sits beside the others in `useRoute.ts`. The page reads one overview and reads it again after each action. It uses the existing `ConfirmDialog`, `Sheet`, `Switch`, `ViewSelector` (for the tabs and the name choice) and `EditorBadge`. The phone tab bar is not shown on it, as drawn.

### Choices where the design is silent

While the first state request is in flight the code screen shows only the wordmark, and if it cannot reach the server the existing offline banner with Retry shows. The "Registered as ..." banner stays for 2 seconds. A failed admin action with no drawn error uses the existing "Check your connection" or "Try again shortly" wording.

The design checks the code before the label. Here the page checks for an empty code, label and name first, because only the server can reject a wrong code.

`?admin=false` is a preview switch of the design files, so the app ignores it and uses the real admin right.

## Differences left from the design files

The register and add-name dialogs focus their first field when they open, which the design files do not show.

The other differences predate this change and are left for later. The phone's Changes tab has a "Dark" switch that `calendar-phone.html` does not draw. On a device with a mouse, the buttons of a confirm dialog are 37px high, against 44px drawn. Serif headings are 3 to 5% wider than drawn, because `web/index.html` loads Newsreader without the `opsz` (optical size) axis. The items of the category legend are about 4px further apart than drawn. The desktop day view box is about 18px shorter than drawn.

On a phone the Add new name sheet has 12px under its heading against 14px drawn.

## Risks / Trade-offs

- [The cookie travels unencrypted on the home network] → Tailscale traffic is encrypted; HTTPS stays out of scope and the wiki says so.
- [A flood of new devices evicts a real waiting code] → cap of 100 waiting devices and the rate limit; acceptable for a home network.
- [The last admin device is removed or lost] → rerun the SQL from the wiki page.
- [A device used on both addresses is listed twice] → the wiki says to register once per address and label each.
- [Hand-written SQL has a typo] → the script is tested against the schema and reports the rows it changed.
- [An old page still open sends `editor`] → it is ignored, and the request is refused as unregistered anyway.

## Migration Plan

1. Back up the data folder as the deployment page says.
2. Update to the new release. Step 2 of the schema runs at start and only adds tables.
3. Open the calendar on the admin's device and run the SQL from the wiki page with the shown code.
4. Register the other devices from the admin page.

Rollback is setting the earlier `CALENDAR_VERSION`. The older server ignores the new tables, so the database need not be restored, and the calendar is open to everyone again.
