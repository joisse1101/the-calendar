# Calendar server reference

This page holds the facts to look up about the calendar server: endpoints, the device check, fields, error codes, the limits, the camera feed, the page files and the environment variables. For what the server does and how to run it, see the [overview](overview.md). For why it is built this way, see the [design](design.md).

All API paths start with `/api`, API bodies are JSON, field names are camelCase, and times are ISO 8601 date-times such as `2030-01-15T09:00:00Z`.

## Endpoints

| Method and path | Body or query | Success | Errors |
| --- | --- | --- | --- |
| `GET /api/events` | query `from` and `to`, both required date-times, at most 100 days apart | 200 `{ "events": [...] }`, events and [occurrences](#repeating-events) that [overlap the range](#start-end-and-time-zone), ordered by start and then id | 400 |
| `GET /api/events/:id` | query `occurrenceDate`, optional | 200 and the stored event, or with `occurrenceDate` that occurrence | 400, 404 |
| `POST /api/events` | `title`, `start`, `end`, `allDay` (optional), `timeZone`, `people`, `repeat` | 201 and the event at version 1 | 400 |
| `PUT /api/events/:id` | the same fields plus `version`, and for a series `scope` and `occurrenceDate` | 200 and the [changed event](#what-a-scoped-change-does) | 400, 404, 409 |
| `DELETE /api/events/:id` | `version`, and for a series `scope` and `occurrenceDate` | 204 and no body | 400, 404, 409 |
| `GET /api/change-log` | query `limit` and `before`, both optional whole numbers | 200 `{ "entries": [...] }`, newest first | 400 |

These requests manage devices and names. The first two need only a registered device, which can change its own name and colour with `PATCH /api/me`; the rest need an admin device.

| Method and path | Body | Success | Errors |
| --- | --- | --- | --- |
| `POST /api/device/session` | none | 200 and the [device state](#device-state) | |
| `PATCH /api/me` | at least one of `name` and `colour` | 200 and the new [device state](#device-state) | 400, 401, 403, 409 |
| `GET /api/admin/overview` | none | 200 `{ "names": [...], "log": [...] }` | |
| `POST /api/admin/names` | `name`, `isAdmin` (optional, defaults to false) | 201 and the name | 400, 409 |
| `PATCH /api/admin/names/:id` | exactly one of `isAdmin` and `isDisabled` | 200 and the name | 400, 403, 404 |
| `POST /api/admin/devices` | `code`, `label`, `nameId` | 201 and the device | 400, 429 |
| `DELETE /api/admin/devices/:id` | none | 204 and no body | 400, 404 |

These requests read the [camera feed](#camera-feed) and need a registered device.

| Method and path | Query | Success | Errors |
| --- | --- | --- | --- |
| `GET /api/camera/items` | `date`, required, a date such as `2026-12-20` | 200 `{ "state": "off" }` or `{ "state": "ok", "items": [...] }` | 400, 503 |
| `GET /api/camera/days` | `from` and `to`, both required dates, at most 100 days apart | 200 `{ "state": "off" }` or `{ "state": "ok", "days": [...] }` | 400, 503 |

Every endpoint can also answer 400 for a write that is not declared as JSON, 429 from the rate limit and 500 for a fault. Every endpoint but `POST /api/device/session` can answer 401 or 403 from the device check. An unknown route answers 404 with code `not_found` to a registered device.

## Devices and the device check

Each request under `/api` passes these checks in order:

1. The [rate limit](#rate-limit).
2. A `POST`, `PUT`, `PATCH` or `DELETE` must have the content type application/json, also when its body is empty. Parameters such as a character set and capital letters are accepted.
3. The device check: the cookie must belong to a registered device under a name that is not disabled. Only `POST /api/device/session`, matched exactly, is exempt.
4. Under `/api/admin`, the name must have the admin right.

The cookie is `calendar_device`. The session request sets it with `HttpOnly`, `SameSite=Strict`, `Path=/` and a life of 400 days, without `Secure`, and renews it each time. A request without a cookie, or with one the server does not know, gets a new one there. No other request creates a device or sets the cookie.

The server keeps a removed device only for the logs. It is not listed under its name or counted toward the limit of waiting devices, removing it again answers 404, and its browser counts as one with an unknown cookie.

### Device state

| `status` | Other fields | Meaning |
| --- | --- | --- |
| `pending` | `code`, `expiresAt` | Waiting to be registered |
| `blocked` | none | The device's name is disabled |
| `registered` | `nameId`, `name`, `isAdmin`, `names` | `nameId` and `name` are the device's own name; `names` lists every name as `{ "id", "name", "isDisabled", "colour" }`, disabled ones included, in id order, which is the order added |

A code is 6 capital letters and digits, without 0, O, 1, I and L, and it is sent without the hyphen. It works once and expires 10 minutes after it was made, and the next session request then gives a new one. A typed code may be in lower case and may hold a hyphen or spaces. At most 100 devices wait at a time, and the oldest is discarded to make room.

## Admin fields

| Object | Fields |
| --- | --- |
| Name | `id`, `name`, `isAdmin`, `isDisabled`, `colour`, `devices` |
| Device | `id`, `label`, `lastSeenAt` (date-time or null) |
| Admin log entry | `id`, `actor`, `action`, `target`, `at` |

The log stores ids, and `actor` and `target` are the stored names and device labels, looked up when the log is read.

A name is trimmed, 1 to 60 characters and unique without regard to case. A device label is trimmed and 1 to 60 characters. The `code` sent to register a device is trimmed and 1 to 16 characters, with room for the hyphen or spaces of a typed code. `lastSeenAt` is written at most once a minute. The overview lists names in the order added and the newest 50 log entries, newest first.

| `action` | `target` |
| --- | --- |
| `name_added`, `name_disabled`, `name_enabled`, `admin_given`, `admin_removed` | The name |
| `device_registered` | The label, the word "to" and the name, such as "Kitchen tablet to bob" |
| `device_removed` | The label |
| `name_renamed` | The old name, the word "to" and the new name, such as "bob to Bobby"; both are kept as text, so the entry reads the same after a later rename |

### Colours and renaming yourself

`colour` is one of twelve ids, in the order they are handed out: `blue`, `purple`, `coral`, `lime`, `pink`, `teal`, `amber`, `green`, `red`, `indigo`, `brown`, `slate`. It is `null` for a name added after all twelve were held, so a client must draw a neutral colour for it. No two names hold the same colour. The colours are stored in the `colours` table and a name's colour is its row in `names_to_colours` (see the [design](design.md#colours-and-renaming-yourself)); a name without a row reads as `null`. A name added by an admin gets the first colour in that order that nobody holds. When a database is upgraded, the first twelve names in id order get the colours in that order.

`PATCH /api/me` acts on the name of the device that sends it, so no id is sent, and an admin is not needed. `name` follows the rules of a new name; the same name in another case, for the person's own name, is allowed. A request that changes both is all or nothing. The answer is the `registered` device state with the new name and colours. A colour held by another name answers 409 `colour_taken` with the body `{ "error": { "code": "colour_taken", "message": "..." }, "takenColours": ["blue", ...] }`, where `takenColours` lists the colours other names hold, in the order above, so a client can refresh its picker. Sending the name or colour the person already has succeeds; a rename to the same name writes no log entry. Changing a colour is not logged.

A change to the state a name already has succeeds and writes no entry, and a refused request writes none.

## Event fields

| Field | Type | Meaning |
| --- | --- | --- |
| `id` | whole number | Set by the server |
| `title` | text | Required, 1 to 200 characters |
| `start` | date-time | Start of the event |
| `end` | date-time or null | Null for no end; required on create and edit, see [start, end and time zone](#start-end-and-time-zone) |
| `allDay` | true or false | Defaults to false |
| `timeZone` | text or null | An IANA time zone name such as Europe/London; required on create and edit; null only for an event from before it was stored |
| `people` | list of name ids | Who the event is for, empty for Everyone; required on create and edit, at most 100 positive whole numbers; answers give each id once, in ascending order |
| `repeat` | rule or null | The [repeat rule](#repeat-rule), null for an event that does not repeat; required on create and edit |
| `occurrenceDate` | date or null | The date of the series that this is, in the series' zone; null when the answer is not one occurrence |
| `updatedBy` | name id or null | Who last changed the event's fields or rule; null only for an event from before it was stored that had no log entry |
| `version` | whole number | Starts at 1, goes up by 1 with each edit; sent back on edit and delete; a series has one for all its occurrences |
| `createdAt` | date-time | Set by the server |
| `updatedAt` | date-time | Set by the server on each change of the event's fields or rule |

The change log takes the editor name from the device that sends a create, edit or delete. An `editor` field in the body is ignored.

## Start, end and time zone

Both `end` and `timeZone` have to be in every create and edit, so a page left open from before they existed gets 400 until it is reloaded. A `timeZone` must be a name that the server's `Intl.DateTimeFormat` accepts, and a bare offset such as `+01:00` is refused. An `end` of `null` is always accepted, and any other end is checked by `allDay`:

| `allDay` | `end` must be |
| --- | --- |
| true | the same as or later than `start` |
| false | later than `start`, and on the same calendar day as `start` in `timeZone` |

The day is the one in `timeZone`, not in UTC. A timed event from 11:00 to 13:00 in the Pacific/Auckland zone is therefore accepted, although it starts and ends on different UTC days. An event from before these rules may be a timed one that ends on a later day. It is returned as stored, and an edit has to send an end that passes.

A list request returns an event when it starts no later than `to` and its end is no earlier than `from`. For an event without an end the start stands in for the end, so such an event is listed only when the range holds its start.

## Repeating events

A repeating event is called a series, and each date it gives is an occurrence. The server stores a series once: its `start`, `end` and `timeZone` are those of its first stored date, the anchor. A list request answers one entry per occurrence, each with the series' `id` and `version`, its own `start`, `end` and `occurrenceDate`. `GET /api/events/:id` without `occurrenceDate`, the create answer and the `current` of a 409 give the stored event, with `occurrenceDate` null. The anchor need not be one of the series' dates.

### Repeat rule

| Field | Value | Meaning |
| --- | --- | --- |
| `freq` | `day`, `week`, `month` or `year` | The unit the rule repeats in |
| `every` | 1 to 999 | Every how many units |
| `days` | list of 0 (Monday) to 6 | The weekdays of a weekly rule, which needs at least one; stored empty for other rules |
| `monthBy` | `date` or `weekday` | Whether a monthly rule repeats on the day of the month or on the nth weekday |
| `nth` | 1 to 5, optional | Which weekday of the month, 5 meaning last; the server sets it from the start date when it is missing or does not give that date |
| `ends` | `never`, `date` or `count` | When the series stops |
| `until` | date, needed with `ends` `date` | The last day the series may have, itself included, in the series' zone |
| `count` | 1 to 999, needed with `ends` `count` | How many dates the series has, removed ones included |

The server keeps only the parts that `freq` and `ends` use. A month without the start's day is skipped, so a series on the 31st has no April date, and a yearly series on 29 February happens in leap years only. A skipped date does not count towards `count`. A rule that gives no date from the start date on is refused.

An occurrence keeps the series' local start and end time in its zone, also across a change to or from summer time. A local time that the clocks skip moves forward by the skipped length, and one that they repeat takes the earlier of the two.

### Scope

A change or a delete of a series names `occurrenceDate`, the date the person opened, and `scope`. Both are refused for an event that does not repeat.

| `scope` | A change | A delete |
| --- | --- | --- |
| `one` | Takes that date out of the series and stores the change as a separate event; `repeat` must be null | Takes that date out of the series |
| `following` | Ends the series the day before and starts a new one; from the first date it is the same as `all` | Ends the series the day before; from the first date it deletes the series |
| `all` | Changes the series | Deletes the series |

### What a scoped change does

With `following` or `all`, `timeZone` must be the series' own, so a series keeps one zone for its whole life. A start or an end sent as the occurrence has it leaves the series' local start or end time as it was, each on its own, so an occurrence that the clocks shifted does not move the other dates. Moving the date moves the series by as many days, and weekly days sent unchanged move with it. A removed date stays removed when the date does not move, and is forgotten when it does. A series left with no date is deleted.

The answer is the new event when the change made one, which is the case for `one` and for `following` after the first date. Otherwise it is the series. The stored series keeps its `updatedBy` and `updatedAt` when dates are only taken out of it. In the rare case that a change leaves neither, the answer holds the sent fields under the old id although nothing is stored.

## Who an event is for

The server first drops repeated ids from a sent `people` list and sorts it. A list equal to the one the event already has is then kept as it is, so an edit of the title never changes who the event is for. Any other list is handled by these rules:

- An id that belongs to no name is refused.
- A disabled name is refused unless the event already had it.
- A list that is exactly all enabled names is stored as empty, which means Everyone.

A refusal answers 400 with code `bad_request` and a message that starts with `people:`, and nothing is stored or logged. A change is checked in this order, and the first failure is the answer: the event exists (404), the `version` is current (409), `scope` and `occurrenceDate` fit whether the event repeats, the series has that date, the list of people, and the rule gives a date. A series' zone is checked together with its date, before the people. A stale edit therefore answers 409 whatever its list holds.

The ids are stored in the `event_people` table, one row for each event and name. An event for Everyone has no rows, and deleting an event deletes its rows.

| Column | Meaning |
| --- | --- |
| `event_id` | The event; it has no foreign key to `events` |
| `name_id` | The name, a foreign key to `names` |

The names of a series are kept by every event that a scoped change makes from it, including a name disabled since.

A series' removed dates are stored in the `event_exceptions` table, and deleting the series deletes them.

| Column | Meaning |
| --- | --- |
| `event_id` | The series; it has no foreign key to `events` |
| `date` | A date taken out of the series, `yyyy-mm-dd` in its zone |

## Change-log fields

| Field | Type | Meaning |
| --- | --- | --- |
| `id` | whole number | Grows with each change; pass it as `before` to read older entries |
| `eventId` | whole number | The event changed; the event may no longer exist |
| `editor` | text | The stored name of the device that made the change, still shown when the name is later disabled or the device removed |
| `action` | `added`, `edited` or `removed` | What happened |
| `eventTitle` | text | The title at the time of the change, kept after a delete |
| `at` | date-time | When the change happened |
| `scope` | `one`, `following`, `all` or null | The part of a series the change or delete was for; null for a create and for an event that does not repeat |
| `occurrenceDate` | date or null | The date of the series that was opened; null where `scope` is |

One action writes one entry, against the id of the series. The event that a scoped change makes gets no entry of its own, and its `updatedBy` names who made it.

Without `limit` the log returns 50 entries. A `limit` above 200 is cut to 200 and one below 1 is raised to 1. With `before`, only entries with a smaller id come back.

## Error codes

Every error is JSON in the shape `{ "error": { "code": "...", "message": "..." } }`.

| Code | Status | When |
| --- | --- | --- |
| `bad_request` | 400 | A field is missing or invalid, the range of a list is longer than 100 days, `scope` or `occurrenceDate` is missing for a series or sent for a one-off, the series has no event on `occurrenceDate`, the rule gives no date (the message of each of these starts with the field, such as `repeat:`), `timeZone` is not a known zone name, `end` breaks its [rule](#start-end-and-time-zone), `people` names an unknown id or adds a disabled name (the message starts with `people:`), the body is not JSON or not declared as JSON, the id is not a positive whole number, or a device is being registered to a missing or disabled name; the message says which |
| `code_invalid` | 400 | No waiting device is showing the code: it is wrong, used or expired |
| `device_unregistered` | 401 | The request comes from a device that is not registered |
| `device_blocked` | 403 | The device's name is disabled |
| `admin_required` | 403 | An admin request from a name without the admin right |
| `own_name` | 403 | An admin tried to disable their own name or remove their own admin right |
| `not_found` | 404 | The event, occurrence, name, registered device or route does not exist |
| `name_taken` | 409 | A name that differs only in case, or not at all, already exists |
| `colour_taken` | 409 | Another name holds the colour; the body also holds `takenColours` |
| `version_conflict` | 409 | The sent `version` is not current; the body also holds `current`, the event as it is now |
| `rate_limited` | 429 | The client used up its requests in the window; the `Retry-After` header gives the seconds to wait |
| `code_attempts` | 429 | The admin device sent too many wrong codes; the `Retry-After` header gives the seconds to wait |
| `feed_unreadable` | 503 | `CAMERA_FEED` is set but the folder cannot be resolved or read, or is not a folder; also answered on `/footage` |
| `internal` | 500 | An unexpected fault; the message has no stack trace |

## Rate limit

Each client address may make 120 requests to `/api/*` in a 60-second window. The window starts at the address's first request and the count starts again when it ends. The count lives in memory, so a restart resets it. The address is the socket address, and `X-Forwarded-For` is ignored unless `TRUSTED_PROXY` is `true`.

## Wrong-code limit

After 10 wrong codes from one admin device within 10 minutes of the first, its registration requests answer 429 until those 10 minutes end, even with a right code. A missing or disabled name does not count. Each admin device is counted on its own, in memory, so a restart clears the count.

## Camera feed

The feed is the folder named by `CAMERA_FEED`, laid out as `<year>/<month>/<day>/<file>` with a four-digit year and two-digit month and day. A file counts only when its name is anything without `/` or `\` followed by `_`, 14 digits for the local date and time as `YYYYMMDDHHMMSS`, and `.mp4` or `.jpg`, and when that stamp is a real time on the date of its folder. Any other file is not listed and cannot be fetched.

Each item of a day is `{ "name", "kind", "time", "lengthSeconds" }`. `kind` is `video` or `image`, `time` is the stamp as a local date-time with no zone, such as `2026-12-20T06:57:53`, and `lengthSeconds` is a number or null. Items are ordered by `time`, then video before image, then name. A day with no folder gives an empty list. `days` holds each date in the range, both ends included, that has at least one matching file, in order.

Files come from `GET /footage/<year>/<month>/<day>/<file>`, which is outside `/api`, so the [rate limit](#rate-limit) does not count it, but it needs a registered device like the API. The answer is an MP4 video or a JPEG picture by content type, with `Accept-Ranges: bytes` and `Cache-Control: private, no-store`. A request with a single range such as `bytes=0-99`, `bytes=100-` or `bytes=-100` answers 206 with `Content-Range`. A range that starts past the end of the file answers 416 with `Content-Range: bytes */<size>`. Any other `Range` value is ignored and the whole file is sent. An unset feed, an unknown file, a name or date that does not pass the rules above and a path that leads out of the feed all answer 404 `not_found`.

A video's length is read from the `mvhd` box inside the `moov` box of a plain MP4, reading headers only, with at most 3 decimals. It is null for an image and for a video that has no readable `moov` and `mvhd`, a zero length, a broken box or a truncated file, which covers a file still being written and a fragmented MP4. A failed read gives null for that item and never fails the day. At most 8 headers are read at once.

The server keeps each length it read in memory, keyed by the file's real path, size and modified time, so a changed file is read again. It never keeps the length of a file modified in the last minute, and the cache is empty after a restart.

A path is built only from the checked parts and is refused unless its real path (after symbolic links are resolved) lies inside the real path of the feed, so a link that leads out is not followed. Nothing in the feed is opened for writing.

Unchecked: the feed was not tried on a real camera folder or on a real Raspberry Pi. Unchecked: the file is closed when a client disconnects in the middle of a stream; the code cancels the stream for that, but it was not run. Unchecked: a request for several ranges is ignored and the whole file is sent, which the code does but a client was not tried against. Unchecked: the time to list a busy day on a hard drive.

## Page files

With `WEB_DIR` set, the server answers `GET` and `HEAD` requests from the built web page in that folder. These requests are not rate limited and need no registered device.

| Request | Answer |
| --- | --- |
| Anything under `/api` | The API, and an unknown route gets the JSON `not_found` error |
| A path that names a file in the folder | That file |
| A path under `/assets` that names no file | 404 |
| Any other path, such as `/` or `/changes` | `index.html`, so the page can handle its own routes |
| A method other than `GET` or `HEAD` outside `/api` | 404 |

No file outside the folder is served, whether the path climbs with `..`, encoded dots or encoded slashes.

## Environment variables

| Variable | Default | Meaning |
| --- | --- | --- |
| `DATABASE_FILE` | `data/calendar.db` | Path of the SQLite file; its folder is created when missing <!-- docs-check: ignore --> |
| `PORT` | `3000` | Port to listen on, a whole number from 0 to 65535; the server refuses to start on any other value |
| `TRUSTED_PROXY` | off | Set to `true` only behind a proxy you control, so the first `X-Forwarded-For` address counts as the client address |
| `WEB_DIR` | none | Folder of the built web page, relative to where the server starts or absolute; without it only the API is served, and the server refuses to start when the folder has no `index.html` |
| `CAMERA_FEED` | none | Folder of the camera's files, read only; empty or missing means the camera is off. The folder need not exist at start, and a folder that cannot be read answers 503 `feed_unreadable` when it is asked for |

## Checked and unchecked

Checked against `server/src/app.ts`, `server/src/db.ts`, `server/src/upgradeToOptionalEnds.ts`, `server/src/events.ts`, `server/src/devices.ts`, `server/src/names.ts`, `server/src/rateLimit.ts`, `server/src/index.ts`, `shared/src/index.ts`, `shared/src/repeat.ts` and `shared/src/seriesWrites.ts`; the camera feed section is checked against `server/src/cameraFeed.ts`, `server/src/cameraNames.ts`, `server/src/mp4Length.ts`, `server/src/lengthCache.ts` and `shared/src/camera.ts`, by reading, not by a run. The repeat rules, the scopes and the range limit are checked by tests. The page-file answers are checked by the tests in `server/src/app.test.ts`. A running server was sent `/`, `/changes`, one asset and one event to add and list, before the device check existed. Unchecked: the device and admin endpoints and the other event endpoints were not sent to a running server.
