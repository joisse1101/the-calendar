# Calendar server reference

This page holds the facts to look up about the calendar server: endpoints, fields, error codes, the rate limit, the page files and the environment variables. For what the server does and how to run it, see the [overview](overview.md). For why it is built this way, see the [design](design.md).

All API paths start with `/api`, API bodies are JSON, field names are camelCase, and times are ISO 8601 date-times such as `2030-01-15T09:00:00Z`.

## Endpoints

| Method and path | Body or query | Success | Errors |
| --- | --- | --- | --- |
| `GET /api/events` | query `from` and `to`, both required date-times | 200 `{ "events": [...] }`, events that overlap the range, ordered by start | 400 |
| `GET /api/events/:id` | none | 200 and the event | 400, 404 |
| `POST /api/events` | `title`, `category`, `start`, `end`, `allDay` (optional), `editor` (optional) | 201 and the event at version 1 | 400 |
| `PUT /api/events/:id` | the same fields plus `version` | 200 and the event with its version raised by 1 | 400, 404, 409 |
| `DELETE /api/events/:id` | `version` and `editor` (optional) | 204 and no body | 400, 404, 409 |
| `GET /api/change-log` | query `limit` and `before`, both optional whole numbers | 200 `{ "entries": [...] }`, newest first | 400 |

Every endpoint can also answer 429 from the rate limit and 500 for a fault. An unknown route answers 404 with code `not_found`.

## Event fields

| Field | Type | Meaning |
| --- | --- | --- |
| `id` | whole number | Set by the server |
| `title` | text | Required, 1 to 200 characters |
| `category` | text | Required, free text for now |
| `start` | date-time | Start of the event |
| `end` | date-time | Same as or later than `start` |
| `allDay` | true or false | Defaults to false |
| `version` | whole number | Starts at 1, goes up by 1 with each edit; sent back on edit and delete |
| `createdAt` | date-time | Set by the server |
| `updatedAt` | date-time | Set by the server on each edit |

The body of a create, edit or delete may also hold `editor`, the name of the person making the change. It is trimmed, limited to 60 characters and defaults to `Someone`. It is written only to the change log, and nothing reads it to decide anything.

## Change-log fields

| Field | Type | Meaning |
| --- | --- | --- |
| `id` | whole number | Grows with each change; pass it as `before` to read older entries |
| `eventId` | whole number | The event changed; the event may no longer exist |
| `editor` | text | The name sent with the change |
| `action` | `added`, `edited` or `removed` | What happened |
| `eventTitle` | text | The title at the time of the change, kept after a delete |
| `at` | date-time | When the change happened |

Without `limit` the log returns 50 entries. A `limit` above 200 is cut to 200 and one below 1 is raised to 1. With `before`, only entries with a smaller id come back.

## Error codes

Every error is JSON in the shape `{ "error": { "code": "...", "message": "..." } }`.

| Code | Status | When |
| --- | --- | --- |
| `bad_request` | 400 | A field is missing or invalid, the end is before the start, the body is not JSON or the id is not a positive whole number; the message names the first bad field |
| `not_found` | 404 | The event or the route does not exist |
| `version_conflict` | 409 | The sent `version` is not current; the body also holds `current`, the event as it is now |
| `rate_limited` | 429 | The client used up its requests in the window; the `Retry-After` header gives the seconds to wait |
| `internal` | 500 | An unexpected fault; the message has no stack trace |

## Rate limit

Each client address may make 120 requests to `/api/*` in a 60-second window. The window starts at the address's first request and the count starts again when it ends. The count lives in memory, so a restart resets it. The address is the socket address, and `X-Forwarded-For` is ignored unless `TRUSTED_PROXY` is `true`.

## Page files

With `WEB_DIR` set, the server answers `GET` and `HEAD` requests from the built web page in that folder. These requests are not rate limited.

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

## Checked and unchecked

Checked against `server/src/app.ts`, `server/src/events.ts`, `server/src/rateLimit.ts`, `server/src/index.ts` and `shared/src/index.ts`. The page-file answers are checked by the tests in `server/src/app.test.ts`. A running server was sent `/`, `/changes`, one asset and one event to add and list. Unchecked: the other endpoints were not sent to a running server.
