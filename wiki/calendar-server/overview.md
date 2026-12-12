# Calendar server

The calendar server stores events in one SQLite file and offers them to the web screens as a JSON API. Everybody who can reach it can read and change every event, because the calendar has no sign-in. This page says what the server does and how to run and test it.

| I want to | Do this |
| --- | --- |
| Start the server and the web dev server together | Run `npm run dev` from the repo root |
| Build every package | Run `npm run build` |
| Run all tests | Run `npm test` |
| Run the tests of one file | Run `npm test -- server/src/events.test.ts` |
| Run one test by name | Run `npm test -- server/src/events.test.ts -t "stale"` |
| Look up an endpoint, a field or an error code | Read the [reference](reference.md) |
| Change the port or the database file | Set `PORT` or `DATABASE_FILE`, see the [reference](reference.md#environment-variables) |
| Understand why it is built this way | Read the [design](design.md) |

## What the server does

The server lets a client list the events that overlap a date range, read one event, add one, edit one and delete one. It also keeps a change log: each add, edit and delete writes one row that says who did it, what happened and to which event. The log row is written in the same database transaction as the change, so an event never changes without its log row.

Two people may edit the same event at once. Each event carries a `version` number that goes up by one with every edit. An edit or delete must name the version the client last saw, and when that is not the current version the server answers 409 with the current event instead of overwriting it. The server never applies last-write-wins, which means the later save simply replacing the earlier one.

The server also limits each client address to 120 requests per 60 seconds, so one visitor cannot flood the calendar. The [reference](reference.md#rate-limit) has the details.

## Run it

Install once with `npm install` from the repo root, which installs all three packages (`shared`, `server` and `web`) through npm workspaces. Then run `npm run dev`. The server listens on port 3000 and the Vite dev server forwards its `/api` requests to it.

The database file is created on the first start, together with its folder. Without `DATABASE_FILE` it is `data/calendar.db` under the folder you started the server from. <!-- docs-check: ignore -->

## Test it

`npm test` runs Vitest once over all packages. The server tests use an in-memory database and call the app without opening a port, so they touch no file and need no running server. Rate-limit tests use a fake clock.

## Checked and unchecked

Checked against the code: the commands in the table, the defaults and the behavior described above. Unchecked: running `npm run dev` end to end on a fresh machine was not repeated while writing this page.
