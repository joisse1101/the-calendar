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
- `upgradeToIds.ts` and `upgradeToOptionalEnds.ts` are the schema steps that are written in code.
- `events.ts` holds the event and change-log operations, each write in one transaction.
- `devices.ts` holds device tokens, security codes, device state and the checks of who may do what.
- `names.ts` holds the admin changes, the admin overview and the count of wrong codes.
- `app.ts` holds the routes and the mapping from errors to responses, built by `createApp(db, options)`.
- `rateLimit.ts` holds the rate-limit middleware.
- `cameraFeed.ts` is the one module that touches the camera folder, with `cameraNames.ts` (file names), `mp4Length.ts` (video length) and `lengthCache.ts` (remembered lengths) beside it.
- `index.ts` reads the environment and starts the listener; nothing runs when it is only imported.
- `testing/` holds the test helper that registers a device, and is left out of the build.

Because `createApp` takes the database as an argument, a test passes an in-memory database and never touches a file. `events.ts`, `devices.ts` and `names.ts` take the database and a clock and import nothing from Hono.

### Serving the page

`createApp` takes an optional `webDir`, and `index.ts` passes it `WEB_DIR`. The Hono Node adapter's `serveStatic` delivers the files, mounted after the API routes and only for reads outside `/api`. A read that names no file gets `index.html`, because the browser handles routes such as `/changes` and a reload must reach the page. Under `/assets` a missing file stays 404, so a broken build shows as a missing file instead of HTML in place of a script.

Without `WEB_DIR` nothing changes, so development keeps using the Vite dev server. `index.ts` refuses to start when the folder has no `index.html`, so a wrong setting shows at start instead of as a 404 later. Serving the files from nginx was passed over because the page and the API would then be two things to version together.

### Schema

Nine tables hold everything. `events` has the fields in the [reference](reference.md#event-fields), except `people` and `occurrenceDate`, with columns named in snake case, such as `all_day` and, for `repeat`, `repeat_rule`. It also has `local_start` and `local_end` for [series](#repeating-events), and an index on `start`. The other eight are below, and `change_log` also has an index on its id in descending order.

| Table | Columns |
| --- | --- |
| `names` | `id`, `name` (unique, ignoring case), `is_admin`, `is_disabled`, `created_at` |
| `devices` | `id`, `token_hash` (unique), `name_id`, `label`, `code` (unique), `code_expires_at`, `last_seen_at`, `created_at`, `removed_at` |
| `change_log` | `id`, `event_id`, `editor_id`, `action`, `event_title`, `at`, `scope`, `occurrence_date` |
| `admin_log` | `id`, `actor_id`, `action`, `target_name_id`, `target_device_id`, `at`, `old_name`, `new_name` |
| `event_people` | `event_id`, `name_id` (the two together are the key) |
| `event_exceptions` | `event_id`, `date` (the two together are the key) |
| `colours` | `colour_id`, `colour` (unique), seeded with the twelve ids |
| `names_to_colours` | `name_id` (the key), `colour_id` (unique) |

A `devices` row is waiting, registered or removed, and a table check enforces the shape of each.

| State | Has | Has not |
| --- | --- | --- |
| Waiting | a code and its expiry | a name, a label, `removed_at` |
| Registered | a name and a label | a code, `removed_at` |
| Removed | `removed_at` and a label, and a name when one is known | a code |

One table for waiting and registered devices was chosen over a separate table of codes, because registering would then have to copy the token hash between tables, which makes SQL written by hand error-prone. The `created_at` columns default to the same text form as the times the server writes, so SQL written by hand supplies no times. The unique rule on `names` ignores case only for ASCII letters, so the server also compares lower-cased names before an insert.

The schema is a list of steps, and the database's `user_version` setting records how many have run. A later change adds a step instead of editing an old one. A step is SQL text or, where SQL alone would be hard to read or test, a function, and each runs in one transaction with its version number. Times are stored as ISO text so they sort correctly across time zones. The database refuses an empty or over-long title, an end before the start and an unknown action. An end may be absent, and so may the time zone, which events from before it was stored do not have. `change_log.event_id` has no foreign key because a delete removes the event but must keep its history.

The fourth step drops the `category` column of `events`, so the upgrade discards every stored category and keeps everything else. It is a step of its own because earlier steps are not edited. Assumed: a release from before it starts on an upgraded database and fails when it saves a change, because it writes the dropped column, so going back needs the backup made before the update.

The fifth step adds `event_people`. No rows means Everyone, so events from before it need no data step and are all for Everyone.

The sixth step, `upgradeToOptionalEnds`, makes `end` optional and adds `time_zone`. SQLite cannot change a column, so the step rebuilds `events` with the same ids. It notes the highest id handed out before it drops the old table and restores it afterwards, because a deleted event's id would otherwise be given to a new event, which would inherit its change-log rows.

The same step removes the end of each timed event that lasts exactly one hour, compared as instants. The app used to fill that end in, and such an end cannot be told from one a person meant. Every other end is kept, and `version` and `updated_at` do not change. Before the step is saved, SQLite's `foreign_key_check` runs, and a reference that points at no row stops the step with its table and rowid, so nothing changes and the server does not start. See [Fixing a stopped upgrade](../deployment/fixing-a-stopped-upgrade.md).

Assumed: a release from before this step starts on an upgraded database but does not list events without an end, because its range query compares the end. Going back therefore needs the backup made before the update.

The seventh step adds what repeats need: the columns `repeat_rule`, `updated_by`, `local_start` and `local_end` of `events`, the table `event_exceptions`, and the columns `scope` and `occurrence_date` of `change_log`. It only adds, so every stored row is kept. Existing events do not repeat, and `updated_by` is filled from each event's newest log entry, so an event names the same last editor as before.

Assumed: a release from before this step starts on an upgraded database, but shows a series only on its first stored date and lets an edit or delete of it act on all its dates. Going back therefore needs the backup made before the update.

### Ends and time zones

The rule for an end is in `shared/src/index.ts`, so the server and the fake server of the web tests apply the same one. A timed end has to fall on the start's day, and which day that is depends on a time zone, so each write sends the zone and the server stores it. The stored zone also lets a later change repeat events at the same local time. Times are still shown in the browser's own zone, so a viewer far from the editor may see an end on the next day.

`end` is required and may be `null`, so that a client that leaves it out cannot remove an end by accident.

### Repeating events

A series is one `events` row whose `start`, `end` and `time_zone` are those of its first stored date, the anchor, with the rule as JSON in `repeat_rule`. Its occurrences are worked out when a range is read and are never stored. Dates a person took out are rows of `event_exceptions`, which has no foreign key to `events` for the same reason as `event_people`. The range of a list is limited to 100 days so that one request cannot expand a series over centuries; the page asks for at most 42.

`local_start` and `local_end` are the series' local start and end times, in milliseconds after local midnight. They are kept beside the anchor's instants because an instant cannot express a time that the anchor date skips, as when a series is split on the day the clocks go forward. They are set only on a row with a rule and are not part of any API answer.

The dates, the occurrences and what a scoped change or delete stores are pure functions in `shared/src/repeat.ts` and `shared/src/seriesWrites.ts`. `planEventCreate`, `planEventUpdate` and `planEventDelete` in `shared/src/index.ts` add the checks of people and of the scope of a one-off, and fix the order of the checks. The server and the fake server of the web tests both use them, so only reading and writing the records differs between the two.

The rule-gives-a-date check is part of the schema of a create, but not of an edit, where it runs after the version check, so that a stale edit is a clash whatever its rule.

### Who an event is for

An event's people are rows of `event_people` and not a JSON column on `events`, because a column of text cannot refer to `names`. The table has no foreign key to `events`, so that a later step can rebuild `events` without dropping the old table firing that key. `events.ts` therefore deletes an event's rows itself, in the transaction that deletes the event, and `events.id` is `AUTOINCREMENT`, so an id is never reused.

`people` is required on every write, so that a client that forgets it, such as a page left open across the update, cannot turn an event into Everyone by accident. What a sent list is stored as is one function, `normalisePeople` in `shared/src/index.ts`, which the server and the fake server of the web tests both use. It keeps a list equal to the stored one without checking it, so that names added or disabled later do not change an old event when its title is edited. The [reference](reference.md#who-an-event-is-for) lists its rules.

The server runs it inside the write's transaction, after the version check and, for a series, after the check of the scope and the date. A stale edit is therefore reported as a clash and not as a bad list, and a refused list leaves the event, its people and the log as they were.

### Names and devices are stored once

Each name and each device label is stored in one row, and both logs refer to it by id. The server looks the text up when it reads a log, so the log answers hold text and no ids. Name ids reach `shared/` and `web/` through `people` and the device state. `listChangeLog` in `events.ts` returns the stored name as `editor`, and `readOverview` in `names.ts` returns `actor` and `target`, building the target of a registration from the device's label and name. An entry therefore shows a name with the capitals of its stored form.

The change log refers to a name and not to a device, because the device already determines the name and recording both would store it twice. An admin-log entry has one column for a target name and one for a target device, and a table check requires the right one for the action. One id whose meaning depends on the action was passed over, because only a real column can carry a foreign key. The event title in the change log stays as text, because it records the title at that time.

An entry must outlive what it names. Names are never deleted or renamed, and a removed device keeps its row.

### A removed device keeps its row

Removing a device sets `removed_at` and replaces `token_hash` with `removed-<id>`, which no SHA-256 hash can equal. Every query that means a live device also requires `removed_at IS NULL`: the lookup by token, the second read of the acting device, the list for the admin page, removal itself and the limit on waiting devices. The last one matters most, because without it the limit would try to delete a removed device that has no name. A separate table of removed devices was passed over, because a log entry would then have to say which table it points into.

### The upgrade to ids

The third step, `upgradeToIds`, turns the text in both logs of an earlier database into ids. It adds each editor in the change log that matches no stored name as a disabled name. It recreates the devices removed earlier from the admin log: a removal is paired with the registration of the same label before it, after the devices that still exist have claimed theirs. A removal without a registration gets a removed device with no name, and a registration whose device was deleted by hand gets a removed device dated at the upgrade. Two removed devices with the same label can be paired the wrong way round, and both entries read the same either way.

A row that cannot be converted without guessing stops the step. That is a name or label outside 1 to 60 characters, a device that is neither waiting nor registered, a device that points at no name, an admin-log actor or name target that is not stored, a log row with an unknown action, or a registration target that does not end in exactly one stored name. Nothing changes, the server does not start, and the error lists every such row by table, id and reason, without names or labels, so the log holds no personal data. Guessing or dropping a row was rejected by the project owner.

Assumed: a release from before this step cannot use an upgraded database, because it reads and writes columns that no longer exist, so going back needs the backup made before the update.

### Stale-version rule

An edit or delete reads the event and compares its version inside the transaction that writes it: absent means 404, and another version means 409 with the current event in the body. The read comes first because what a scoped change stores depends on the stored series. The server runs one write at a time, so two writers cannot both win, and the later one is told to reload rather than overwriting the first.

A series has one version, which every change or delete of any of its dates raises. Two people who opened different dates therefore clash too, because a change to one date rewrites the series.

### Rate limit

The limit is a fixed window of 120 requests per 60 seconds per client address, kept in a memory map that drops windows when they end. It is a Hono middleware on `/api/*`, and the clock, the limits and the address lookup can be passed in so tests control time. The address is the socket address, and `X-Forwarded-For` is ignored unless `TRUSTED_PROXY` is `true`, because a client could otherwise fake its address. A sliding window was passed over because it costs more code for no gain at this size. The limit resets on restart and is not shared between processes, which is acceptable while one process runs.

### Device check

A server-set cookie holds 32 random bytes, and the database stores only their SHA-256 hash. The cookie is `HttpOnly` so page scripts cannot read it, which a token kept in the browser's own storage would not give. It has no `Secure` flag because the Pi serves plain http, so it travels unencrypted on the home network. The server replaces any token it does not recognise, so a client never chooses its own.

One middleware on `/api/*` turns the cookie into a device and name, and refuses the request otherwise. It covers every route, so a new route is refused by default, and only the session request is exempt. A second middleware on `/api/admin/*` requires the admin right. A refused request creates no row and sets no cookie, and its only write is the last-seen time of a known device.

A write must declare a JSON body, because a form on another site cannot, which blocks a forged form post.

### Admin changes

Each admin change and its log row share one transaction, which first reads the acting device again. Two admins who disable each other therefore cannot both succeed. An admin cannot disable their own name or remove their own admin right, so there is always an admin left by name.

Wrong codes are counted per admin device in memory, like the rate limit. A stored count and a reset button were passed over as more than a home calendar needs.

### Colours and renaming yourself

Each name holds at most one of twelve colours, kept in two tables, not on `names` itself: `colours` (`colour_id`, `colour`, seeded with the twelve ids in the default order) and `names_to_colours` (`name_id`, `colour_id`). The `names` and `colours` tables are the sources of truth and `names_to_colours` only pairs them; `name_id` is its primary key and `colour_id` is UNIQUE, so a name and a colour each appear once. A colour is read with `names LEFT JOIN names_to_colours LEFT JOIN colours`. A name with no colour has no pairing, because twelve unique colours cannot cover a thirteenth name; cycling the colours past twelve would have given two people one colour. The eighth step creates both tables, seeds `colours` and pairs the names that exist with the colours in id order, up to the twelfth, so an upgrade keeps every stored row. The ninth step rebuilds `admin_log` for `name_renamed`. `PATCH /api/me` is the one route outside `/api/admin` that changes a name. It takes no id and uses the name of the calling device, so a member can only change their own. A rename and a colour sent together share one transaction.

A rename is logged as `name_renamed` with `old_name` and `new_name` as text. The log otherwise refers to names by id, but an id can only show a name's newest spelling, so the old and new spelling are kept in the entry. Its actor still reads as the person's current name. A colour change writes no log entry: it is cosmetic, and the issue asked only for renames.

### The camera feed

`createApp` takes an optional `cameraFeed`, and `index.ts` builds it from `CAMERA_FEED`. Without it the list routes answer `off` and `/footage` answers 404, so a missing setting is a normal state and not a fault. `index.ts` does not check the folder at start, so the server runs before the drive is mounted, and an unreadable folder is reported when it is asked for, as 503 `feed_unreadable`, which a client can tell apart from an empty day.

Files are served from `/footage`, outside `/api`, and not from an `/api` route. A day of thumbnails is one request per picture, and that would use up the 120 requests per 60 seconds that [the rate limit](#rate-limit) allows. `/footage` still goes through the device check, so only a registered device reads it, and it is kept out of the page fallback so that a missing file is a 404 and never the calendar page. Single-range requests are answered with 206 and 416 because a browser's video player seeks that way. Anything else in `Range`, such as several ranges, is ignored and the whole file is sent, because that is valid and needs no extra code.

The length of a video is read in `mp4Length.ts` from the `mvhd` header inside `moov`, reading only box headers and never the picture data, so a day of long videos is listed without reading them. A file that is damaged, still being written or fragmented has no usable header, and its length is unknown instead of guessed, because a wrong length shown to a person is worse than none. A failed read never fails the day. Reads are capped at 8 at once, so listing a day does not open hundreds of files together.

Lengths are kept in a memory cache, `lengthCache.ts`, keyed by real path, size and modified time, so a changed file is read again. A file modified in the last minute is never kept, because the camera may still be writing it. A memory cache was chosen over a stored one because the feed is read only and the cache needs no migration: it is empty after a restart and fills again on the next listing. Assumed: reading the headers again after a restart is cheap enough on the Pi, because the reads are small, but it was not timed.

The feed is protected in three layers, so that no one fault lets the calendar change the footage. Docker mounts the folder read only, the Linux permissions of the service account allow reads and no writes, and the code never opens a file for writing and refuses any path whose real path (symbolic links resolved) lies outside the real feed folder. How to set up the first two is on the [deployment overview](../deployment/overview.md).

### Editor name

The editor name is the name of the device that sends the change, taken from the device check, and an `editor` field in a request is ignored. The log stores the id of that name, so the entry keeps showing it when the name is disabled or the device removed.

`events.updated_by` holds the same id for the last change of the event's fields or rule. It is stored on the event because an event made by a scoped change has no log entry of its own. Taking dates out of a series raises its version and leaves `updated_by`, so the other dates still name the right person.

## Checked and unchecked

Checked against the code in `server/src/` and `shared/src/`. Assumed: better-sqlite3 installs a prebuilt binary on the Node version in use, because the install worked here but other machines were not tried. The upgrade to ids is checked by tests on made-up databases. Unchecked: the upgrade on a database from a real installation.
